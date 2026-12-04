import { frontMessageText } from '@/lib/workspace/card-qr/front-message'
import { NextResponse } from 'next/server'
import sharp from 'sharp'
import { cardQrErrorResponse, loadCardQrContext } from '@/lib/workspace/card-qr/context'
import { parseCardQrDesign } from '@/lib/workspace/card-qr/design'
import { assertPostcardsEnabled } from '@/lib/workspace/card-qr/postcard-checkout'
import { postcardProofDigest, postcardRenderInputs } from '@/lib/workspace/card-qr/postcard-files'
import { readPostcardOptions, savePostcardProfile } from '@/lib/workspace/card-qr/postcard-profile'
import { buildPostcardPrintPdf } from '@/lib/workspace/card-qr/postcard-render'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 60

export async function PUT(request: Request) {
  try {
    assertPostcardsEnabled()
    const context = await loadCardQrContext(request)
    const options = readPostcardOptions(await request.json())
    await savePostcardProfile(context.supabase, context.repId, options, Boolean(context.settings.profilePhotoUrl))
    return NextResponse.json({ ok: true })
  } catch (error) {
    return cardQrErrorResponse(error)
  }
}

export async function POST(request: Request) {
  try {
    assertPostcardsEnabled()
    const context = await loadCardQrContext(request)
    const body = await request.json()
    const output = body?.output
    if (output !== 'front' && output !== 'thank-you' && output !== 'back' && output !== 'pdf') throw new SyntaxError()
    const preview = body?.preview === true && (output === 'front' || output === 'back')
    const files = postcardRenderInputs(context, parseCardQrDesign(body?.design), body?.theme, readPostcardOptions(body?.options))
    const warnings: string[] = []
    let data: Buffer
    if (output === 'pdf') {
      const [front, back] = await Promise.all([files.front(), files.back()])
      data = await buildPostcardPrintPdf(front, back)
    } else {
      data = output === 'back' ? await files.back(warning => { warnings.push(warning) })
        : await files.front(output === 'thank-you' || (preview && Boolean(frontMessageText(files.snapshot)), output === 'thank-you' && !files.snapshot.frontMessage))
    }
    const digest = output === 'pdf' ? null : postcardProofDigest(data)
    if (preview) {
      data = await sharp(data).resize(960).webp({ quality: 90 }).toBuffer()
    }
    const extension = preview ? 'webp' : output === 'pdf' ? 'pdf' : 'png'
    // Some photographic PNGs and CMYK PDFs exceed the function's buffered body limit.
    let offset = 0
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        if (offset >= data.length) {
          controller.close()
          return
        }
        const chunk = data.subarray(offset, offset + 256 * 1024)
        controller.enqueue(new Uint8Array(chunk))
        offset += chunk.length
      },
    })
    return new NextResponse(preview ? new Uint8Array(data) : stream, {
      headers: {
        'Content-Type': output === 'pdf' ? 'application/pdf' : `image/${extension}`,
        'Cache-Control': 'private, no-store',
        ...(preview && warnings.length ? { 'X-Postcard-Warnings': encodeURIComponent(JSON.stringify(warnings)) } : {}),
        ...(digest ? { 'X-Postcard-Proof': digest } : {}),
        ...(!preview ? {
          'Content-Disposition': `attachment; filename="sparkle-postcard-${files.theme.id}-${output}.${extension}"`,
        } : {}),
      },
    })
  } catch (error) {
    return cardQrErrorResponse(error)
  }
}
