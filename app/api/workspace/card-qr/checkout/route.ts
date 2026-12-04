import { startPrintOrderCheckout } from '@/lib/workspace/card-qr/print-order'
import { readCardQrProofApproval, isCompleteCardQrShipAddress } from '@/lib/workspace/card-qr/ship-address'
import { readCardQrShipAddress } from '@/lib/workspace/card-qr/ship-address-store'
import { renderCardQrCardFiles } from '@/lib/workspace/card-qr/card-files'
import { attachCardQrCheckoutSession, createPendingCardQrOrder, markCardQrCheckoutFailed, storeCardQrProofFiles } from '@/lib/workspace/card-qr/proof-snapshot'
import { readCardQrDesignTheme } from '@/lib/workspace/card-qr/design-theme'
import { NextResponse } from 'next/server'
import Stripe from 'stripe'
import { parseCardQrDesign } from '@/lib/workspace/card-qr/design'
import {
  assertCardQrStripeTestKey,
  buildCardQrCheckoutParams,
} from '@/lib/workspace/card-qr/checkout'
import {
  cardQrErrorResponse,
  loadCardQrContext,
} from '@/lib/workspace/card-qr/context'
import { isCardQrPackQuantity } from '@/lib/workspace/card-qr/pricing'
import { ServiceError } from '@/lib/services/errors'
import { assertPostcardsEnabled, buildPostcardCheckoutParams } from '@/lib/workspace/card-qr/postcard-checkout'
import { postcardProofDigest, postcardRenderInputs } from '@/lib/workspace/card-qr/postcard-files'
import { readPostcardOptions } from '@/lib/workspace/card-qr/postcard-profile'
import { buildPostcardPrintPdf } from '@/lib/workspace/card-qr/postcard-render'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 60

export async function POST(request: Request) {
  try {
    const context = await loadCardQrContext(request)
    const body = await request.json().catch(() => {
      throw new SyntaxError('Invalid request payload.')
    })
    if (body?.cart === true) return NextResponse.json({ url: await startPrintOrderCheckout(context) })
    const postcard = body?.productType === 'postcards'
    if (postcard) assertPostcardsEnabled()
    if (body?.productType !== undefined && !postcard && body.productType !== 'business_cards') throw new SyntaxError()
    const liveKey = assertCardQrStripeTestKey(process.env.STRIPE_SECRET_KEY, process.env, postcard)
    const quantity =
      body && typeof body === 'object'
        ? (body as { quantity?: unknown }).quantity
        : null
    if (!isCardQrPackQuantity(quantity)) {
      throw new ServiceError({
        code: 'CARD_QR_QUANTITY_INVALID',
        message: 'Print quantity must be 500 or 1000.',
        userMessage: `Choose 500 or 1,000 ${postcard ? 'postcards' : 'cards'}.`,
        statusCode: 400,
      })
    }
    const record = body && typeof body === 'object'
      ? (body as { design?: unknown; appearancePreset?: unknown; theme?: unknown; approval?: unknown; postcardOptions?: unknown; postcardProof?: { front?: unknown; back?: unknown } })
      : {}
    const design = parseCardQrDesign(record.design)
    const override = postcard ? null : readCardQrDesignTheme(record.theme, context.settings.appearancePreset)
    const appearancePreset = override ?? (
      typeof record.appearancePreset === 'string'
        ? record.appearancePreset
        : context.settings.appearancePreset)
    // Gate (Louis, Oct 11): a saved US address and both proof approvals, checked on the server.
    const approval = readCardQrProofApproval(record.approval)
    if (!approval.detailsConfirmed || !approval.qrScanned) {
      throw new ServiceError({
        code: 'CARD_QR_PROOF_NOT_APPROVED',
        message: 'Checkout needs both proof approvals.',
        userMessage: 'Check both proof boxes before ordering.',
        statusCode: 409,
      })
    }
    const saved = await readCardQrShipAddress(context.supabase, context.repId)
    if (!saved.address || !isCompleteCardQrShipAddress(saved.address)) {
      throw new ServiceError({
        code: 'CARD_QR_ADDRESS_REQUIRED',
        message: 'Checkout needs a saved shipping address.',
        userMessage: 'Save your shipping address before ordering.',
        statusCode: 409,
      })
    }
    const approvedAt = new Date().toISOString()
    let designTheme = override ?? 'site'
    let postcardOptions
    let proof
    if (postcard) {
      const proofDigest = record.postcardProof
      if (!proofDigest || typeof proofDigest.front !== 'string' || typeof proofDigest.back !== 'string') {
        throw postcardProofChanged()
      }
      const files = postcardRenderInputs(context, design, record.theme, readPostcardOptions(record.postcardOptions))
      const [front, back] = await Promise.all([files.front(), files.back()])
      if (postcardProofDigest(front) !== proofDigest.front || postcardProofDigest(back) !== proofDigest.back) {
        throw postcardProofChanged()
      }
      const pdf = await buildPostcardPrintPdf(front, back)
      proof = await storeCardQrProofFiles(context.repId, { front, back, pdf }, true)
      postcardOptions = files.snapshot
      designTheme = files.theme.id
    } else {
      const files = await renderCardQrCardFiles(context, design, record.theme, 'pdf')
      if (files.status !== 'ok' || !files.pdf || !files.front || !files.back) {
        throw new ServiceError({
          code: 'CARD_QR_PROOF_RENDER_FAILED',
          message: `Proof render returned ${files.status}.`,
          userMessage:
            files.status === 'too_full' ? files.warnings[files.warnings.length - 1] ?? 'Your card is too full to print.' : 'We could not make your print proof. Nothing was charged.',
          statusCode: 422,
        })
      }
      proof = await storeCardQrProofFiles(context.repId, { pdf: files.pdf, front: files.front, back: files.back })
    }
    const order = await createPendingCardQrOrder({
      repId: context.repId,
      quantity,
      destinationUrl: context.destinationUrl,
      design,
      designTheme,
      postcardOptions,
      address: saved.address,
      approval,
      approvedAt,
      proof,
      livemode: liveKey,
    })
    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY as string, {
      apiVersion: '2026-03-25.dahlia',
      typescript: true,
    })
    let session: Stripe.Checkout.Session
    try {
      const checkoutInput = {
        repId: context.repId,
        email: context.rep.email,
        quantity,
        origin: context.origin,
        orderId: order.id,
        orderNumber: order.orderNumber,
      }
      session = await stripe.checkout.sessions.create(postcard
        ? buildPostcardCheckoutParams(checkoutInput)
        : buildCardQrCheckoutParams({ ...checkoutInput, destinationUrl: context.destinationUrl, design, appearancePreset }),
      )
    } catch (error) {
      await markCardQrCheckoutFailed(order.id)
      if (!(error instanceof Stripe.errors.StripeError)) throw error
      console.error('Card & QR Stripe checkout failed', {
        orderId: order.id,
        type: error.type,
        code: error.code,
      })
      throw new ServiceError({
        code: 'CARD_QR_CHECKOUT_UNAVAILABLE',
        message: 'Stripe could not create the print Checkout session.',
        userMessage: 'Checkout is not available right now. Nothing was charged. Please try again in a few minutes or reach out to Louis directly.',
        statusCode: 502,
      })
    }
    if (session.livemode !== liveKey || !session.url) {
      await markCardQrCheckoutFailed(order.id)
      throw new ServiceError({
        code: 'CARD_QR_LIVE_STRIPE_BLOCKED',
        message: 'Refused a live or incomplete print Checkout session.',
        userMessage: postcard ? 'Postcard checkout is not available right now.' : 'Business card checkout is not available right now.',
        statusCode: 403,
      })
    }
    await attachCardQrCheckoutSession(order.id, session.id)
    return NextResponse.json({ url: session.url })
  } catch (error) {
    return cardQrErrorResponse(error)
  }
}

function postcardProofChanged() {
  return new ServiceError({
    code: 'POSTCARD_PROOF_CHANGED',
    message: 'The submitted postcard proof no longer matches the current render.',
    userMessage: 'Your postcard proof changed. Check the refreshed preview and approve it again.',
    statusCode: 409,
  })
}
