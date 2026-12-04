import type { SupabaseClient } from '@supabase/supabase-js'
import { createAdminClient } from '@/lib/supabase/admin'
import { ServiceError } from '@/lib/services/errors'
import { BIZCARD_THEMES } from './bizcard-themes'
import { printSocialAccounts } from './bizcard-copy'
import { renderCardQrCardFiles } from './card-files'
import type { loadCardQrContext } from './context'
import { parseCardQrDesign, type CardQrDesign } from './design'
import { readCardQrDesignTheme } from './design-theme'
import { assertPostcardsEnabled } from './postcard-checkout'
import { postcardProofDigest, postcardRenderInputs } from './postcard-files'
import type { PostcardOptionsSnapshot } from './postcard-options'
import { readPostcardOptions } from './postcard-profile'
import { buildPostcardPrintPdf } from './postcard-render'
import { isCardQrPackQuantity } from './pricing'
import { CARD_QR_PROOF_BUCKET, storeCardQrProofFiles } from './proof-snapshot'
import { cardQrThemeLabel } from './printer-approval'
import { readCardQrProofApproval } from './ship-address'
import type { PrintCartItem } from './print-cart-types'

type Context = Awaited<ReturnType<typeof loadCardQrContext>>
export type CartRow = {
  id: string
  product_type: PrintCartItem['product']
  quantity: PrintCartItem['quantity']
  amount_cents: number
  design_snapshot: CardQrDesign & { socials?: PrintCartItem['socials']; themeLabel?: string; renderTheme?: string }
  postcard_options: PostcardOptionsSnapshot | null
  theme_choice: string
  design_theme: string
  theme_label: string
  proof_approved_at: string
  proof_front_path: string
  proof_pdf_path: string
}

export function printCartError(message: string, code = 'PRINT_CART_CHANGED', statusCode = 409) {
  return new ServiceError({ code, message, userMessage: message, statusCode })
}

export async function readPrintCartRows(db: SupabaseClient, repId: string) {
  const rows: CartRow[] = []
  const pageSize = 500
  for (let start = 0; ; start += pageSize) {
    const { data, error } = await db.from('rep_print_cart_items').select('*').eq('rep_id', repId)
      .order('created_at').order('id').range(start, start + pageSize - 1)
    if (error) throw printCartError('Could not load your order. Try again.', 'PRINT_CART_READ_FAILED', 503)
    rows.push(...(data as CartRow[]))
    if (data.length < pageSize) return rows
  }
}

export function printCartItem(row: CartRow): PrintCartItem {
  const options = row.postcard_options
  return {
    id: row.id, product: row.product_type, quantity: row.quantity, amountCents: row.amount_cents,
    theme: row.theme_choice, themeLabel: row.theme_label, design: parseCardQrDesign(row.design_snapshot),
    postcardOptions: options ? readPostcardOptions(options) : null,
    socials: row.design_snapshot.socials ?? [], approvedAt: row.proof_approved_at,
    thumbnail: '/api/workspace/card-qr/cart?thumbnail=' + row.id,
  }
}

export async function savePrintCartItem(context: Context, body: Record<string, unknown>, id?: string) {
  const product = body.productType
  const quantity = body.quantity
  const postcard = product === 'postcards'
  if (postcard) assertPostcardsEnabled()
  if ((!postcard && product !== 'business_cards') || !isCardQrPackQuantity(quantity)) throw new SyntaxError()
  const db = createAdminClient()
  if (id) {
    const { data, error } = await db.from('rep_print_cart_items').select('id')
      .eq('id', id).eq('rep_id', context.repId).maybeSingle()
    if (error || !data) throw printCartError('That item is no longer in your order.')
  }
  const design = parseCardQrDesign(body.design)
  const approval = readCardQrProofApproval(body.approval)
  if (!approval.detailsConfirmed || !approval.qrScanned) throw printCartError('Check both proof boxes before adding this item.')
  const themeChoice = typeof body.theme === 'string' ? body.theme : 'site'
  let theme = postcard ? 'site' : readCardQrDesignTheme(themeChoice, context.settings.appearancePreset) ?? 'site'
  let themeLabel = cardQrThemeLabel(theme)
  let renderTheme = theme
  let options: PostcardOptionsSnapshot | null = null
  let front: Buffer
  let back: Buffer
  let pdf: Buffer
  if (postcard) {
    const files = postcardRenderInputs(context, design, themeChoice, readPostcardOptions(body.postcardOptions))
    const rendered = await Promise.all([files.front(), files.back()])
    front = rendered[0]
    back = rendered[1]
    options = files.snapshot
    theme = files.theme.id
    renderTheme = theme
    themeLabel = files.theme.label
    assertProof(body.postcardProof, front, back)
    pdf = await buildPostcardPrintPdf(front, back)
  } else {
    const files = await renderCardQrCardFiles(context, design, themeChoice, 'pdf')
    if (files.status !== 'ok' || !files.front || !files.back || !files.pdf) {
      throw printCartError(files.status === 'too_full' ? files.warnings.at(-1) ?? 'Your card is too full to print.' : 'Could not make your print proof.', 'PRINT_CART_PROOF_FAILED', 422)
    }
    renderTheme = files.key
    if (theme === 'site') themeLabel = cardQrThemeLabel(BIZCARD_THEMES[files.key].qrTheme)
    front = files.front
    back = files.back
    pdf = files.pdf
    assertProof(body.cardProof, front, back)
  }
  const proof = await storeCardQrProofFiles(context.repId, { front, back, pdf }, postcard)
  const now = new Date().toISOString()
  const row = {
    rep_id: context.repId, product_type: product, quantity, theme_choice: themeChoice,
    design_theme: theme, theme_label: themeLabel, destination_url: context.destinationUrl,
    design_snapshot: { ...design, socials: printSocialAccounts(context.settings.socialHandles, design), themeLabel, renderTheme },
    postcard_options: options,
    details_confirmed_at: approval.detailsConfirmedAt ?? now, qr_scan_confirmed_at: approval.qrScannedAt ?? now,
    proof_approved_at: now, proof_front_path: proof.paths.front, proof_back_path: proof.paths.back,
    proof_pdf_path: proof.paths.pdf, proof_pdf_sha256: proof.sha256,
  }
  const table = db.from('rep_print_cart_items')
  const saved = id ? table.update(row).eq('id', id).eq('rep_id', context.repId) : table.insert(row)
  const { data, error } = await saved.select().single()
  if (error || !data) {
    await db.storage.from(CARD_QR_PROOF_BUCKET).remove(Object.values(proof.paths))
    throw printCartError('Could not save the item. Try again.')
  }
  return printCartItem(data as CartRow)
}

function assertProof(value: unknown, front: Buffer, back: Buffer) {
  const proof = value as { front?: unknown; back?: unknown } | null
  if (proof?.front !== postcardProofDigest(front) || proof?.back !== postcardProofDigest(back)) {
    throw printCartError('Your proof changed. Check the refreshed preview and approve it again.', 'PRINT_CART_PROOF_CHANGED')
  }
}
