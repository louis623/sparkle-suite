import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { cardQrErrorResponse, loadCardQrContext } from '@/lib/workspace/card-qr/context'
import { printCartError, printCartItem, readPrintCartRows, savePrintCartItem } from '@/lib/workspace/card-qr/print-cart'
import { CARD_QR_PROOF_BUCKET } from '@/lib/workspace/card-qr/proof-snapshot'

export const runtime = 'nodejs'
export const maxDuration = 60

function validId(value: unknown): value is string {
  return typeof value === 'string' && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value)
}

export async function GET(request: Request) {
  try {
    const context = await loadCardQrContext(request)
    const thumbnail = new URL(request.url).searchParams.get('thumbnail')
    if (!thumbnail) {
      const items = (await readPrintCartRows(context.supabase, context.repId)).map(printCartItem)
      return NextResponse.json({ items }, { headers: { 'Cache-Control': 'private, no-store' } })
    }
    if (!validId(thumbnail)) throw new SyntaxError()
    const { data, error } = await context.supabase.from('rep_print_cart_items').select('proof_front_path')
      .eq('id', thumbnail).eq('rep_id', context.repId).maybeSingle()
    if (error || !data) throw printCartError('That proof is no longer in your order.', 'PRINT_CART_NOT_FOUND', 404)
    const signed = await createAdminClient().storage.from(CARD_QR_PROOF_BUCKET).createSignedUrl(data.proof_front_path, 300, {
      transform: { width: 160, resize: 'contain', quality: 75 },
    })
    if (signed.error || !signed.data) throw printCartError('Could not load the proof thumbnail.', 'PRINT_CART_THUMBNAIL_FAILED', 503)
    return NextResponse.redirect(signed.data.signedUrl, { headers: { 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer' } })
  } catch (error) {
    return cardQrErrorResponse(error)
  }
}

async function save(request: Request, edit: boolean) {
  try {
    const context = await loadCardQrContext(request)
    const body = await request.json()
    if (!body || typeof body !== 'object' || (edit && !validId(body.id))) throw new SyntaxError()
    return NextResponse.json({ item: await savePrintCartItem(context, body, edit ? body.id : undefined) })
  } catch (error) {
    return cardQrErrorResponse(error)
  }
}

export async function POST(request: Request) { return save(request, false) }
export async function PATCH(request: Request) { return save(request, true) }

export async function DELETE(request: Request) {
  try {
    const context = await loadCardQrContext(request)
    const id = new URL(request.url).searchParams.get('id')
    if (!validId(id)) throw new SyntaxError()
    const { error } = await createAdminClient().from('rep_print_cart_items').delete().eq('id', id).eq('rep_id', context.repId)
    if (error) throw printCartError('Could not remove the item. Try again.')
    return NextResponse.json({ ok: true })
  } catch (error) {
    return cardQrErrorResponse(error)
  }
}
