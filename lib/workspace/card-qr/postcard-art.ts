import path from 'node:path'
import { Resvg } from '@resvg/resvg-js'
import sharp from 'sharp'
import { POSTCARD_WIDTH as W, POSTCARD_HEIGHT as H, postcardStyles, type PostcardTheme } from './postcard-themes'

const skins = path.join(process.cwd(), 'public/amethyst/skins')
const stills = path.join(process.cwd(), 'lib/workspace/card-qr/postcard-stills')
const canvas = (background: string) => sharp({ create: { width: W, height: H, channels: 3, background } })
export const postcardSvg = (body: string, defs = '') =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs>${defs}</defs>${body}</svg>`
export function rasterSvg(svg: string) {
  return new Resvg(svg, { font: { loadSystemFonts: false } }).render().asPng()
}
const rgb = (hex: string) => [1, 3, 5].map(start => Number.parseInt(hex.slice(start, start + 2), 16))
const smooth = (value: number) => {
  const t = Math.min(1, Math.max(0, value))
  return t * t * (3 - 2 * t)
}

export function postcardSpeckles(seed: string, width: number, count: number, color: string) {
  let state = [...seed].reduce((value, ch) => (value * 31 + ch.charCodeAt(0)) >>> 0, 19)
  function next() {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
  return Array.from({ length: count }, () =>
    `<circle cx="${Math.floor(next() * width)}" cy="${Math.floor(next() * H)}" r="${1 + Math.floor(next() * 2)}" fill="${color}" opacity="${(0.16 + next() * .28).toFixed(3)}"/>`,
  ).join('')
}

async function colorField(theme: PostcardTheme) {
  const style = postcardStyles[theme.id]
  const back = rgb(theme.text_colors.back)
  const first = rgb(style.glow?.[0] ?? style.accent)
  const second = rgb(style.glow?.[1] ?? theme.text_colors.script)
  const data = Buffer.alloc(W * H * 3)
  for (let y = 0; y < H; y++) {
    const dy1 = ((y - Math.floor(H * .46)) / (H * .55)) ** 2
    const dy2 = ((y - Math.floor(H * .28)) / (H * .40)) ** 2
    for (let x = 0; x < W; x++) {
      const a = Math.max(0, 1 - ((x - Math.floor(W * .62)) / (W * .55)) ** 2 - dy1) ** 1.4 * .42
      const b = Math.max(0, 1 - ((x - Math.floor(W * .22)) / (W * .45)) ** 2 - dy2) ** 1.6 * .28
      const shade = 1 - (Math.abs(x / (W - 1) - .5) * 1.4 + Math.abs(y / (H - 1) - .5)) * .25
      const index = (y * W + x) * 3
      for (let c = 0; c < 3; c++) data[index + c] = back[c] + ((first[c] - back[c]) * a + (second[c] - back[c]) * b) * shade
    }
  }
  return sharp(data, { raw: { width: W, height: H, channels: 3 } })
    .composite([{ input: rasterSvg(postcardSvg(postcardSpeckles(theme.id, W, 160, style.accent))) }]).png().toBuffer()
}

async function officialSource(theme: PostcardTheme): Promise<Buffer> {
  if (theme.id === 'amethyst' || theme.id === 'macies_christmas_globe') {
    return sharp(path.join(stills, theme.id === 'amethyst' ? 'unicorn.webp' : 'globe.webp')).png().toBuffer()
  }
  if (theme.art_path === '__witch_composite__') {
    const base = sharp(path.join(skins, 'halloween-pumpkin-witch/hero-desktop.webp'))
    const { width, height } = await base.metadata()
    const sprite = sharp(path.join(skins, 'halloween-pumpkin-witch/witch.webp'))
    const crop = await sprite.extract({ left: 101, top: 34, width: 1523, height: 870 }).png().toBuffer()
    const w = Math.floor(width * .44)
    const witch = await sharp(crop).resize(w, Math.floor(870 * w / 1523), { fit: 'fill' }).png().toBuffer()
    return base.composite([{ input: witch, left: Math.floor(width * .30), top: Math.floor(height * .02) }]).png().toBuffer()
  }
  if (theme.art_path === '__gnome_composite__') {
    const base = sharp(path.join(skins, 'gnome-garden/forest.webp'))
    const { width, height } = await base.metadata()
    const sprite = sharp(path.join(skins, 'gnome-garden/gnome.webp'))
    const size = await sprite.metadata()
    const h = Math.floor(height * .46)
    const w = Math.floor(size.width * h / size.height)
    const gnome = await sprite.resize(w, h, { fit: 'fill' }).png().toBuffer()
    return base.composite([{ input: gnome, left: Math.floor(width * .62) - Math.floor(w / 2), top: height - h - Math.floor(height * .06) }]).png().toBuffer()
  }
  // Proof metadata contains absolute reference paths. Resolve only the committed skin asset suffix.
  const asset = theme.art_path?.split('/public/amethyst/skins/')[1]
  if (!asset) throw new Error(`Missing postcard art for ${theme.id}`)
  return sharp(path.join(skins, asset)).png().toBuffer()
}

async function cover(src: Buffer, width: number, height: number, fx: number, fy: number) {
  const scale = Math.max(W / width, H / height)
  const w = Math.max(W, Math.round(width * scale))
  const h = Math.max(H, Math.round(height * scale))
  const resized = await sharp(src).resize(w, h, { fit: 'fill' }).png().toBuffer()
  return sharp(resized).extract({ left: Math.round((w - W) * fx), top: Math.round((h - H) * fy), width: W, height: H })
}

async function clipToCanvas(input: Buffer, x: number, y: number) {
  const { width, height } = await sharp(input).metadata()
  const left = Math.max(0, -x)
  const top = Math.max(0, -y)
  return {
    input: await sharp(input).extract({ left, top, width: Math.min(width - left, W - Math.max(0, x)), height: Math.min(height - top, H - Math.max(0, y)) }).png().toBuffer(),
    left: Math.max(0, x), top: Math.max(0, y),
  }
}

async function placeUnicorn(src: Buffer, width: number, height: number, scale: number, left: number, top: number) {
  // Extend the official frame with sky sampled away from the unicorn. A broad
  // fade blends the wisps at the frame edge while the solid figure stays sharp.
  const padLeft = Math.max(8, Math.ceil(left / scale + 8))
  const padTop = Math.max(140, Math.ceil(top / scale + 8))
  const padRight = Math.max(180, Math.ceil((W - left) / scale - width + 8))
  const padBottom = Math.max(140, Math.ceil((H - top) / scale - height + 8))
  const fieldWidth = width + padLeft + padRight
  const fieldHeight = height + padTop + padBottom
  const sky = async (box: sharp.Region) => {
    const crop = await sharp(src).extract(box).png().toBuffer()
    return sharp(crop).resize(fieldWidth, fieldHeight, { fit: 'cover' }).blur(28).removeAlpha().raw().toBuffer()
  }
  const [leftSky, topSky, source] = await Promise.all([
    sky({ left: 0, top: 0, width: Math.floor(width * .38), height }),
    sky({ left: Math.floor(width * .70), top: 0, width: width - Math.floor(width * .70), height: Math.floor(height * .26) }),
    sharp(src).removeAlpha().raw().toBuffer(),
  ])
  for (let i = 0; i < leftSky.length; i++) leftSky[i] = leftSky[i] * .7 + topSky[i] * .3
  const sourceSum = [0, 0, 0]
  const skySum = [0, 0, 0]
  let darkSamples = 0
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < 24; x++) {
      const fieldPixel = ((padTop + y) * fieldWidth + padLeft + width + x) * 3
      for (let c = 0; c < 3; c++) skySum[c] += leftSky[fieldPixel + c]
      if (x >= 20) continue
      const pixel = (y * width + width - 20 + x) * 3
      if (.3 * source[pixel] + .59 * source[pixel + 1] + .11 * source[pixel + 2] > 88) continue
      for (let c = 0; c < 3; c++) sourceSum[c] += source[pixel + c]
      darkSamples++
    }
  }
  const shift = sourceSum.map((sum, c) => darkSamples ? sum / darkSamples - skySum[c] / (24 * height) : 0)
  for (let i = 0; i < leftSky.length; i++) leftSky[i] = Math.min(255, Math.max(0, leftSky[i] + shift[i % 3]))

  const underlay = await sharp(leftSky, { raw: { width: fieldWidth, height: fieldHeight, channels: 3 } })
    .composite([{ input: src, left: padLeft, top: padTop }]).png().toBuffer()
  const softened = await sharp(underlay).blur(36).png().toBuffer()
  const pixels = Buffer.alloc(width * height * 4)
  const core = Buffer.alloc(width * height)
  for (let i = 0; i < core.length; i++) {
    const r = source[i * 3], g = source[i * 3 + 1], b = source[i * 3 + 2]
    const light = .3 * r + .59 * g + .11 * b
    core[i] = light > 110 || (r > g + 20 && b > 60 && light > 85) ? 255 : 0
  }
  const solid = await sharp(core, { raw: { width, height, channels: 1 } })
    .erode(2).blur(3).toColourspace('b-w').raw().toBuffer()
  const fadeRight = Math.max(120, Math.round(160 / scale))
  const fadeTop = Math.max(80, Math.round(110 / scale))
  const fadeBottom = Math.max(80, Math.round(100 / scale))
  const fadeLeft = Math.max(24, Math.round(40 / scale))
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x
      const fade = smooth(Math.min((x + .5) / fadeLeft, (width - x - .5) / fadeRight, (y + .5) / fadeTop, (height - y - .5) / fadeBottom))
      const interior = x < width - fadeRight && y >= Math.max(24, Math.floor(fadeTop / 3)) && y < height - Math.max(32, Math.floor(fadeBottom / 2))
      source.copy(pixels, i * 4, i * 3, i * 3 + 3)
      pixels[i * 4 + 3] = Math.round(Math.max(fade * 255, interior ? solid[i] : 0))
    }
  }
  const blended = await sharp(softened).composite([
    { input: pixels, raw: { width, height, channels: 4 }, left: padLeft, top: padTop },
  ]).png().toBuffer()
  const resized = await sharp(blended).resize(Math.round(fieldWidth * scale), Math.round(fieldHeight * scale), { fit: 'fill' }).png().toBuffer()
  return canvas('#26105c').composite([
    await clipToCanvas(resized, Math.round(left - padLeft * scale), Math.round(top - padTop * scale)),
  ]).png().toBuffer()
}

async function placeSubject(src: Buffer, theme: PostcardTheme) {
  const { width, height } = await sharp(src).metadata()
  const [sx, sy, sr, sb] = theme.fit.subject!
  const [tx, ty, tr, tb] = theme.fit.target!
  const scale = Math.min((tr - tx - 16) / (sr - sx), (tb - ty - 16) / (sb - sy))
  const left = Math.round((tx + tr - (sx + sr) * scale) / 2)
  const top = Math.round((ty + tb - (sy + sb) * scale) / 2)
  if (theme.fit.feather === 0) return placeUnicorn(src, width, height, scale, left, top)

  // The globe uses its recorded contain-subject blend. Other photographic fits
  // fill the bleed with the source art and never take this path.
  const w = Math.round(width * scale)
  const h = Math.round(height * scale)
  const resized = await sharp(src).resize(w, h, { fit: 'fill' }).removeAlpha().raw().toBuffer()
  const background = await (await cover(src, width, height, .5, .5)).blur(52).png().toBuffer()
  const pixels = Buffer.alloc(w * h * 4)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      const fade = smooth(Math.min(x, y, w - 1 - x, h - 1 - y) / theme.fit.feather!)
      resized.copy(pixels, i * 4, i * 3, i * 3 + 3)
      pixels[i * 4 + 3] = Math.round(255 * fade)
    }
  }
  const foreground = await sharp(pixels, { raw: { width: w, height: h, channels: 4 } }).png().toBuffer()
  return sharp(background).composite([
    { input: rasterSvg(postcardSvg(`<rect width="${W}" height="${H}" fill="${theme.text_colors.back}" opacity=".08"/>`)) },
    await clipToCanvas(foreground, left, top),
  ]).png().toBuffer()
}

async function fitArt(theme: PostcardTheme) {
  if (theme.fit_mode === 'color_field') return colorField(theme)
  const src = await officialSource(theme)
  const { width, height } = await sharp(src).metadata()
  const fit = theme.fit
  switch (theme.fit_mode) {
    case 'cover_wave':
    case 'cover_full_bleed':
      return (await cover(src, width, height, fit.fx!, fit.fy!)).png().toBuffer()
    case 'fill_height_flush_right': {
      const [w, h] = fit.placed_size!
      const [x, y] = fit.offset!
      const resized = await sharp(src).resize(w, h, { fit: 'fill' }).png().toBuffer()
      return canvas(theme.text_colors.back).composite([await clipToCanvas(resized, x, y)]).png().toBuffer()
    }
    case 'cover_width_edge_fill': {
      // The witch is bottom-aligned on the proof's black sky extension.
      const [w, h] = fit.placed_size!
      const [, y] = fit.offset!
      const resized = await sharp(src).resize(w, h, { fit: 'fill' }).png().toBuffer()
      const edge = await sharp(resized).extract({ left: 0, top: 0, width: w, height: 1 }).removeAlpha().raw().toBuffer()
      const seam = Buffer.alloc(w * 16 * 3)
      for (let row = 0; row < 16; row++) {
        for (let i = 0; i < edge.length; i++) seam[row * edge.length + i] = 4 + (edge[i] - 4) * (row + 1) / 17
      }
      return canvas('#040404').composite([
        { input: seam, raw: { width: w, height: 16, channels: 3 }, left: 0, top: y - 16 },
        { input: resized, left: 0, top: y },
      ]).png().toBuffer()
    }
    case 'contain_subject':
      return placeSubject(src, theme)
    default:
      throw new Error(`Unknown postcard art fit: ${theme.fit_mode}`)
  }
}

const artCache = new Map<string, Promise<Buffer>>()
export function postcardArt(theme: PostcardTheme) {
  const cached = artCache.get(theme.id)
  if (cached) {
    artCache.delete(theme.id)
    artCache.set(theme.id, cached)
    return cached
  }
  if (artCache.size >= 6) artCache.delete(artCache.keys().next().value!)
  const art = fitArt(theme).catch(error => { artCache.delete(theme.id); throw error })
  artCache.set(theme.id, art)
  return art
}

export function postcardWash(theme: PostcardTheme) {
  const wash = postcardStyles[theme.id].wash
  if (!wash) return ''
  const [color, strength, extent] = wash
  const fill = `rgb(${color.join(',')})`
  const right = theme.type_side === 'right'
  const stops = [0, .25, .5, .75, 1].map(t =>
    `<stop offset="${t}" stop-color="${fill}" stop-opacity="${strength / 255 * (right ? 1 - smooth(t) : 1 - t)}"/>`).join('')
  return `<defs><linearGradient id="wash" x1="${right ? 1 : 0}" x2="${right ? 0 : 1}" y2="0">${stops}</linearGradient></defs><rect x="${right ? W * (1 - extent) : 0}" width="${W * extent}" height="${H}" fill="url(#wash)"/>`
}
