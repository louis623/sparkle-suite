import sharp from 'sharp'
import type { TeamPhotoFraming } from '@/lib/amethyst/team-photo-framing'
import { ServiceError } from '@/lib/services/errors'
import { rasterSvg } from './postcard-art'

const MAX_IMAGE_BYTES = 8 * 1024 * 1024
const SIZE = 242

export async function loadPostcardPortrait(url: string, frame: TeamPhotoFraming, background: string) {
  try {
    const photoUrl = new URL(url)
    const origin = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!).origin
    if (
      photoUrl.protocol !== 'https:' || photoUrl.origin !== origin || photoUrl.username || photoUrl.password ||
      !photoUrl.pathname.startsWith('/storage/v1/object/public/public-site-media/')
    ) throw new Error('Portrait outside the project media bucket')
    const response = await fetch(photoUrl, { cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(5000) })
    if (!response.ok || !response.body || Number(response.headers.get('content-length')) > MAX_IMAGE_BYTES) {
      throw new Error('Portrait unavailable or too large')
    }
    let size = 0
    const chunks: Uint8Array[] = []
    for await (const chunk of response.body as unknown as AsyncIterable<Uint8Array>) {
      size += chunk.byteLength
      if (size > MAX_IMAGE_BYTES) throw new Error('Portrait too large')
      chunks.push(chunk)
    }
    const image = sharp(Buffer.concat(chunks), { limitInputPixels: 24_000_000 })
    const format = (await image.metadata()).format
    if (format !== 'jpeg' && format !== 'png' && format !== 'webp') throw new Error('Unsupported portrait format')
    const { data, info } = await image.autoOrient().resize(640, 640, { fit: 'inside', withoutEnlargement: true }).png().toBuffer({ resolveWithObject: true })
    const scale = (frame.fit === 'contain' ? Math.min : Math.max)(SIZE / info.width, SIZE / info.height)
    const w = info.width * scale
    const h = info.height * scale
    const ox = frame.focusX / 100 * SIZE
    const oy = frame.focusY / 100 * SIZE
    return rasterSvg(`<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}">
      <defs><clipPath id="portrait"><circle cx="121" cy="121" r="121"/></clipPath></defs>
      <g clip-path="url(#portrait)">
        <rect width="${SIZE}" height="${SIZE}" fill="${background}"/>
        <image href="data:image/png;base64,${data.toString('base64')}" width="${w}" height="${h}" x="${(SIZE - w) * frame.focusX / 100}" y="${(SIZE - h) * frame.focusY / 100}"
          transform="translate(${ox} ${oy}) rotate(${frame.rotation}) scale(${frame.zoom}) translate(${-ox} ${-oy})"/>
      </g>
    </svg>`)
  } catch {
    throw new ServiceError({
      code: 'POSTCARD_PORTRAIT_UNAVAILABLE',
      message: 'Could not load the stored customer-site portrait.',
      userMessage: 'Could not load your site portrait. Try again or turn off the profile photo for this postcard.',
      statusCode: 422,
    })
  }
}
