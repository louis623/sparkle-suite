import type { SupabaseClient } from '@supabase/supabase-js'
import { frontMessageText } from './front-message'
import { cardQrApproveUrl, cardQrApproverEmail, cardQrThemeLabel } from './printer-approval'
import { cardQrApproverIdempotencyKey, cardQrPrinterIdempotencyKey, isConfirmedSendFailure, sendCardQrEmailViaResend, type CardQrEmailSender } from './order-emails'
import { CARD_QR_PROOF_BUCKET } from './proof-snapshot'
import { POSTCARD_PRINT_SPEC } from './postcard-pricing'
import { cardQrShipAddressSummary, type CardQrShipAddress } from './ship-address'
import type { CartRow } from './print-cart'

type PrintLine = Pick<CartRow, 'design_snapshot' | 'postcard_options' | 'design_theme' | 'quantity' | 'product_type' | 'proof_pdf_path'> & { order_number: string }
const MAX_ATTACHMENT_BYTES = 25_000_000
const LINK_LIFETIME = 7 * 86400

export async function loadPrintOrder(db: SupabaseClient, id: string) {
  const { data, error } = await db.from('rep_print_orders').select('*').eq('id', id).maybeSingle()
  if (error && error.code !== '42P01' && error.code !== 'PGRST205') throw Error('Could not load the print order.')
  return data
}

async function printOrderDetails(db: SupabaseClient, order: NonNullable<Awaited<ReturnType<typeof loadPrintOrder>>>) {
  const [lines, rep] = await Promise.all([
    db.from('rep_card_print_orders').select('order_number, design_snapshot, postcard_options, design_theme, quantity, product_type, proof_pdf_path')
      .eq('print_order_id', order.id).order('line_no').limit(1000),
    db.from('reps').select('display_name, email').eq('id', order.rep_id).single(),
  ])
  const items = (lines.data ?? []) as PrintLine[]
  if (lines.error || rep.error || !rep.data || !items.length) throw Error('Could not load the print order details.')
  for (let offset = items.length; offset < order.item_count; offset = items.length) {
    const { data, error } = await db.from('rep_card_print_orders')
      .select('order_number, design_snapshot, postcard_options, design_theme, quantity, product_type, proof_pdf_path')
      .eq('print_order_id', order.id).order('line_no').range(offset, offset + 499)
    if (error || !data?.length) throw Error('Could not load all of the print proofs.')
    items.push(...data as PrintLine[])
  }
  if (items.length !== order.item_count) throw Error('Could not verify the print order items.')
  const address = order.ship_address as CardQrShipAddress
  const total = '$' + (order.amount_cents / 100).toFixed(2)
  const summary = items.map(item => {
    const postcard = item.product_type === 'postcards'
    const spec = postcard
      ? POSTCARD_PRINT_SPEC.trim + ', ' + POSTCARD_PRINT_SPEC.stock
      : '3.5 × 2 in, two-sided business card'
    return [
      item.order_number, String(item.quantity) + (postcard ? ' postcards' : ' business cards'),
      item.design_snapshot.themeLabel ?? cardQrThemeLabel(item.design_theme),
      frontMessageText(item.postcard_options ?? item.design_snapshot) || 'No front message',
      spec + ', 0.125 in bleed, 300 dpi',
    ].join(' · ')
  })
  return {
    items, rep: rep.data, total, summary,
    address: [cardQrShipAddressSummary(address), address.phone ? 'Phone ' + address.phone : ''].filter(Boolean).join(' · '),
  }
}

async function proofFiles(db: SupabaseClient, items: PrintLine[]) {
  const bucket = db.storage.from(CARD_QR_PROOF_BUCKET)
  const attachments: Array<{ filename: string; content: Buffer }> = []
  let bytes = 0
  for (const item of items) {
    const result = await bucket.download(item.proof_pdf_path)
    if (result.error || !result.data) throw Error('An approved print proof is unavailable.')
    bytes += result.data.size
    if (bytes > MAX_ATTACHMENT_BYTES) {
      const links: string[] = []
      for (const line of items) {
        const signed = await bucket.createSignedUrl(line.proof_pdf_path, LINK_LIFETIME, { download: line.order_number + '.pdf' })
        if (signed.error || !signed.data) throw Error('Could not prepare the proof links.')
        links.push(line.order_number + ' ' + signed.data.signedUrl)
      }
      return { attachments: [], text: ['Proof PDFs · Links expire in 7 days', ...links].join('\n') }
    }
    attachments.push({ filename: item.order_number + '.pdf', content: Buffer.from(await result.data.arrayBuffer()) })
  }
  return { attachments, text: 'Approved proof PDFs are attached.' }
}

export async function sendPrintOrderApproval(id: string, db: SupabaseClient, send: CardQrEmailSender = sendCardQrEmailViaResend) {
  const order = await loadPrintOrder(db, id)
  if (!order || order.status !== 'paid') return 'skipped'
  const { data: claimed, error } = await db.rpc('card_qr_claim_print_order_email', { p_order: id, p_kind: 'approver' })
  if (error) return 'failed'
  if (!claimed) return 'skipped'
  try {
    const details = await printOrderDetails(db, order)
    const files = await proofFiles(db, details.items)
    const approval = cardQrApproveUrl(id)
    if (!approval) throw Error('The approve link is unavailable.')
    await send({
      to: cardQrApproverEmail(), idempotencyKey: cardQrApproverIdempotencyKey(id),
      subject: (order.livemode ? '' : '[TEST] ') + 'APPROVAL NEEDED: ' + order.order_number + ' for Amelia · ' + order.item_count + ' items',
      text: [order.order_number, 'Review the proofs, then use this link to approve the whole order.', approval,
        ...details.summary, 'Ship to ' + details.address, 'All-in total ' + details.total, files.text].join('\n\n'),
      attachments: files.attachments,
    })
    await db.from('rep_print_orders').update({
      fulfillment_email_sent_at: new Date().toISOString(), fulfillment_email_error: null, approver_email_status: 'sent',
    }).eq('id', id)
    return 'sent'
  } catch (error) {
    await db.from('rep_print_orders').update({
      fulfillment_email_error: 'Could not send the print approval email.',
      ...(isConfirmedSendFailure(error) ? { approver_email_status: 'failed' } : {}),
    }).eq('id', id)
    return 'failed'
  }
}

export async function sendPrintOrderConfirmation(id: string, db: SupabaseClient, send: CardQrEmailSender = sendCardQrEmailViaResend) {
  const order = await loadPrintOrder(db, id)
  if (!order || order.status !== 'paid') return
  const details = await printOrderDetails(db, order)
  await send({
    to: details.rep.email, idempotencyKey: 'rep-print-order-' + id,
    subject: 'Your print order ' + order.order_number + ' is in',
    text: ['We received your print order.', ...details.summary, 'All-in total ' + details.total,
      'Ship to ' + details.address, 'Expect your order in about 14 business days.'].join('\n\n'),
  })
}

export async function approvePrintOrder(db: SupabaseClient, id: string, approver: string, send: CardQrEmailSender = sendCardQrEmailViaResend) {
  const order = await loadPrintOrder(db, id)
  if (!order || order.status !== 'paid') return { status: 'not_paid' as const }
  if (!order.printer_approved_at) {
    const result = await db.from('rep_print_orders').update({
      printer_approved_at: new Date().toISOString(), printer_approved_by: approver,
    }).eq('id', id).eq('status', 'paid').is('printer_approved_at', null)
    if (result.error) throw Error('Could not record print approval.')
  }
  if (order.printer_email_sent_at) return { status: 'already_sent' as const }
  const to = process.env.CARD_QR_PRINTER_EMAIL?.trim()
  if (!to) return { status: 'not_configured' as const }
  const { data: claimed, error } = await db.rpc('card_qr_claim_print_order_email', { p_order: id, p_kind: 'printer' })
  if (error || !claimed) return { status: 'in_progress' as const }
  try {
    const details = await printOrderDetails(db, order)
    const files = await proofFiles(db, details.items)
    await send({
      to, idempotencyKey: cardQrPrinterIdempotencyKey(id),
      subject: (order.livemode ? '' : '[TEST] ') + 'Sparkle Suite print order ' + order.order_number,
      text: ['Hi Amelia,', ...details.summary, 'Ship to ' + details.address, 'All-in total ' + details.total,
        files.text, 'Print each item exactly as shown in the approved proof.'].join('\n\n'),
      attachments: files.attachments,
    })
    const saved = await db.from('rep_print_orders').update({
      printer_email_sent_at: new Date().toISOString(), printer_email_to: to,
      printer_email_status: 'sent', printer_email_error: null,
    }).eq('id', id)
    return { status: saved.error ? 'unknown' as const : 'sent' as const }
  } catch (error) {
    await db.from('rep_print_orders').update({
      printer_email_error: 'Could not send the print packet.',
      ...(isConfirmedSendFailure(error) ? { printer_email_status: 'failed' } : {}),
    }).eq('id', id)
    return { status: 'failed' as const }
  }
}
