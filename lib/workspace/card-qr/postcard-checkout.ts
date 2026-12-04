import { ServiceError } from '@/lib/services/errors'
import { cardQrStripeRuntime, isPostcardOrderingEnabled } from './access'
import type { CardQrCheckoutSessionShape } from './checkout'
import { isCardQrPackQuantity, type CardQrPackQuantity } from './pricing'
import { POSTCARD_PACKS } from './postcard-pricing'

export const POSTCARD_STRIPE_PRODUCT = 'workspace_postcards'

export function assertPostcardsEnabled() {
  if (!isPostcardOrderingEnabled()) {
    throw new ServiceError({
      code: 'POSTCARDS_DISABLED',
      message: 'Postcard ordering is disabled.',
      userMessage: 'Postcards are not available right now.',
      statusCode: 404,
    })
  }
}

export function buildPostcardCheckoutParams(input: {
  repId: string
  email: string
  quantity: CardQrPackQuantity
  origin: string
  orderId: string
  orderNumber: string
}) {
  const pack = POSTCARD_PACKS[input.quantity]
  const returnUrl = `${input.origin.replace(/\/$/, '')}/nic-nac?section=card-qr&printProduct=postcards`
  const metadata = {
    sparkle_product: POSTCARD_STRIPE_PRODUCT,
    order_number: input.orderNumber,
    rep_id: input.repId,
  }
  return {
    mode: 'payment' as const,
    customer_email: input.email,
    client_reference_id: input.repId,
    payment_method_types: ['card' as const],
    line_items: [{
      quantity: 1,
      price_data: {
        currency: 'usd' as const,
        unit_amount: pack.amountCents,
        product_data: {
          name: `Sparkle Suite postcards · ${pack.label}`,
          description: `Order ${input.orderNumber}. All-in price: print, tax, and UPS Ground shipping.`,
        },
      },
    }],
    success_url: `${returnUrl}&cardOrder=success&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${returnUrl}&cardOrder=cancelled`,
    metadata: {
      ...metadata,
      order_id: input.orderId,
      environment: cardQrStripeRuntime().environment,
      quantity: String(pack.quantity),
      amount_cents: String(pack.amountCents),
    },
    payment_intent_data: { description: `Sparkle Suite postcards ${input.orderNumber}`, metadata },
  }
}

export function assertPaidPostcardSession(session: CardQrCheckoutSessionShape, repId: string) {
  const metadata = session.metadata
  const quantity = Number(metadata?.quantity)
  const runtime = cardQrStripeRuntime()
  if (
    metadata?.sparkle_product !== POSTCARD_STRIPE_PRODUCT ||
    metadata.environment !== runtime.environment ||
    metadata.rep_id !== repId ||
    session.client_reference_id !== repId ||
    session.mode !== 'payment' ||
    (session.livemode !== false && !(session.livemode === true && runtime.allowLive)) ||
    session.payment_status !== 'paid' ||
    !isCardQrPackQuantity(quantity) ||
    session.amount_total !== POSTCARD_PACKS[quantity].amountCents ||
    session.currency !== 'usd'
  ) {
    throw new ServiceError({
      code: 'CARD_QR_ORDER_NOT_PAID',
      message: 'Checkout session does not match a paid postcard order.',
      userMessage: 'That checkout is not a paid postcard order for this workspace.',
      statusCode: 409,
    })
  }
}
