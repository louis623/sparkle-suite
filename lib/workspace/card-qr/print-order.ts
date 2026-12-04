import type { SupabaseClient } from '@supabase/supabase-js'
import Stripe from 'stripe'
import { createAdminClient } from '@/lib/supabase/admin'
import { cardQrStripeRuntime } from './access'
import { assertCardQrStripeTestKey, type CardQrCheckoutSessionShape } from './checkout'
import type { loadCardQrContext } from './context'
import { frontMessageText } from './front-message'
import { assertPostcardsEnabled } from './postcard-checkout'
import { printCartError, readPrintCartRows, type CartRow } from './print-cart'
import { PRINT_ORDER_LIMIT_MESSAGE } from './print-cart-types'
import { sendPrintOrderApproval, sendPrintOrderConfirmation } from './print-order-emails'
import { isCompleteCardQrShipAddress } from './ship-address'
import { readCardQrShipAddress } from './ship-address-store'

export const PRINT_ORDER_PRODUCT = 'workspace_print_order'
type Context = Awaited<ReturnType<typeof loadCardQrContext>>
type CheckoutParams = NonNullable<Parameters<Stripe['checkout']['sessions']['create']>[0]>
type CheckoutLine = NonNullable<CheckoutParams['line_items']>[number]
type Pack = Pick<CartRow, 'quantity' | 'product_type' | 'amount_cents' | 'design_theme' | 'design_snapshot' | 'postcard_options'> & {
  order_number: string
}

export function printOrderStripeLines(items: Pack[]): CheckoutLine[] {
  const grouped = new Map<string, CheckoutLine>()
  for (const item of items) {
    const message = frontMessageText(item.postcard_options ?? item.design_snapshot)
    const key = JSON.stringify([
      item.product_type, item.design_snapshot.renderTheme ?? item.design_theme, item.quantity, message, item.design_snapshot.socials ?? [],
    ])
    const existing = grouped.get(key)
    if (existing) {
      existing.quantity = (existing.quantity ?? 1) + 1
      continue
    }
    const product = item.product_type === 'postcards' ? 'postcards' : 'business cards'
    grouped.set(key, {
      quantity: 1,
      price_data: {
        currency: 'usd', unit_amount: item.amount_cents,
        product_data: {
          name: 'Sparkle Suite ' + product + ' · ' + item.quantity.toLocaleString('en-US'),
          description: item.order_number + ' · ' + (item.design_snapshot.themeLabel ?? item.design_theme),
        },
      },
    })
  }
  if (grouped.size > 100) throw printCartError(PRINT_ORDER_LIMIT_MESSAGE, 'PRINT_ORDER_LINE_LIMIT')
  return [...grouped.values()]
}

function printStripe() {
  return new Stripe(process.env.STRIPE_SECRET_KEY as string, { apiVersion: '2026-03-25.dahlia', typescript: true })
}

export async function startPrintOrderCheckout(context: Context) {
  const live = assertCardQrStripeTestKey(process.env.STRIPE_SECRET_KEY)
  const saved = await readCardQrShipAddress(context.supabase, context.repId)
  if (!saved.address || !isCompleteCardQrShipAddress(saved.address)) throw printCartError('Save your shipping address before checkout.')
  const cart = await readPrintCartRows(context.supabase, context.repId)
  if (!cart.length) throw printCartError('Add at least one item before checkout.')
  if (cart.some(item => item.product_type === 'postcards')) assertPostcardsEnabled()
  printOrderStripeLines(cart.map(item => ({ ...item, order_number: '' })))

  const db = createAdminClient()
  const stripe = printStripe()
  const version = Object.fromEntries(cart.map(item => [item.id, item.proof_pdf_path]))
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const { data: order, error } = await db.rpc('card_qr_prepare_print_order', {
      p_rep: context.repId, p_live: live, p_address: saved.address, p_cart: version,
    })
    if (error || !order) throw printCartError('Your order changed. Review it and try checkout again.')
    const sameCart = Object.keys(version).length === order.item_count &&
      Object.entries(version).every(([id, path]) => order.cart_version[id] === path)
    const sameAddress = Object.entries(saved.address).every(([key, value]) => order.ship_address[key] === value)
    if (order.stripe_checkout_session_id) {
      const existing = await stripe.checkout.sessions.retrieve(order.stripe_checkout_session_id)
      if (existing.livemode !== live || existing.metadata?.print_order_id !== order.id) {
        throw printCartError('Could not verify the earlier checkout.')
      }
      if (existing.status === 'complete') {
        return context.origin + '/nic-nac?section=card-qr&cardOrder=success&session_id=' + encodeURIComponent(existing.id)
      }
      if (existing.status === 'open' && sameCart && sameAddress && existing.url) return existing.url
      const expired = existing.status === 'expired' ? existing : await stripe.checkout.sessions.expire(existing.id)
      await finishPrintOrder(expired, 'success_page', false, db)
      continue
    }
    if (!sameCart || !sameAddress) throw printCartError('Checkout is still starting. Wait a moment and try again.')
    const lines: Pack[] = []
    for (let offset = 0; offset < order.item_count; offset += 500) {
      const { data, error } = await db.from('rep_card_print_orders')
        .select('order_number, quantity, product_type, amount_cents, design_theme, design_snapshot, postcard_options')
        .eq('print_order_id', order.id).order('line_no').range(offset, offset + 499)
      if (error || !data?.length) throw printCartError('Could not load the stored print proofs.')
      lines.push(...data as Pack[])
    }
    if (lines.length !== order.item_count) throw printCartError('Could not verify the stored print proofs.')
    const session = await stripe.checkout.sessions.create({
      mode: 'payment', payment_method_types: ['card'], client_reference_id: context.repId,
      customer_email: context.rep.email ?? undefined,
      success_url: context.origin + '/nic-nac?section=card-qr&cardOrder=success&session_id={CHECKOUT_SESSION_ID}',
      cancel_url: context.origin + '/nic-nac?section=card-qr&cardOrder=cancelled',
      line_items: printOrderStripeLines(lines),
      metadata: {
        sparkle_product: PRINT_ORDER_PRODUCT, print_order_id: order.id, order_number: order.order_number,
        rep_id: context.repId, environment: cardQrStripeRuntime().environment,
        item_count: String(order.item_count), amount_cents: String(order.amount_cents),
      },
    }, { idempotencyKey: 'print-order-' + order.id })
    if (session.livemode !== live || !session.url || session.amount_total !== order.amount_cents) {
      throw printCartError('Could not verify checkout. Nothing was charged.')
    }
    const result = await db.from('rep_print_orders').update({ stripe_checkout_session_id: session.id })
      .eq('id', order.id).eq('status', 'pending').select('id').single()
    if (result.error) throw printCartError('Could not save checkout. Try again.')
    return session.url
  }
  throw printCartError('Could not restart checkout. Try again.')
}

export async function finishPrintOrder(
  session: CardQrCheckoutSessionShape, via: 'webhook' | 'success_page', paid = true, injectedDb?: SupabaseClient,
) {
  const md = session.metadata
  if (md?.sparkle_product !== PRINT_ORDER_PRODUCT) return { status: 'ignored' as const }
  const runtime = cardQrStripeRuntime()
  const itemCount = Number(md.item_count)
  if (md.environment !== runtime.environment || session.mode !== 'payment' ||
      session.currency !== 'usd' || !session.id || !md.rep_id || session.client_reference_id !== md.rep_id ||
      (session.livemode !== false && !(session.livemode && runtime.allowLive)) ||
      (paid && session.payment_status !== 'paid') || !md.print_order_id ||
      !/^SS-ORD-\d{6}$/.test(md.order_number ?? '') || session.amount_total !== Number(md.amount_cents) ||
      !Number.isSafeInteger(itemCount) || itemCount < 1 || !session.amount_total) return { status: 'refused' as const }
  const db = injectedDb ?? createAdminClient()
  const { data, error } = await db.rpc('card_qr_finish_print_order', {
    p_order: md.print_order_id, p_number: md.order_number, p_rep: md.rep_id, p_live: session.livemode,
    p_session: session.id, p_total: session.amount_total, p_items: itemCount, p_via: via, p_paid: paid,
    p_intent: typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id ?? null,
  })
  if (error) throw Error('Could not update the print order.')
  if (data === 'paid') {
    const id = md.print_order_id
    await Promise.allSettled([sendPrintOrderApproval(id, db), sendPrintOrderConfirmation(id, db)])
  }
  return { status: data as 'paid' | 'already_paid' | 'expired' | 'refused', orderNumber: md.order_number, itemCount, amountCents: session.amount_total }
}
