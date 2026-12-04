import path from 'node:path'
import sharp from 'sharp'
import { ServiceError } from '@/lib/services/errors'
import { textLinkLabel, type CardQrDesign } from './design'
import { assertFlyerQrDecodes } from './flyer-decode'
import { qrModuleColor } from './flyer-contrast'
import { cardQrSvg, CARD_QR_DARK } from './render'
import { printContactIcon, socialIconName } from './print-contact-icons'
import { socialPlatformLabel } from './bizcard-copy'
import { loadPostcardFonts } from './postcard-fonts'
import { postcardArt, postcardSpeckles, postcardSvg, postcardWash, rasterSvg } from './postcard-art'
import {
  POSTCARD_WIDTH as W, POSTCARD_HEIGHT as H, POSTCARD_DPI, POSTCARD_BLEED,
  SAFE_LEFT, SAFE_RIGHT, SAFE_TOP, SAFE_BOTTOM, TRIM_LEFT, TRIM_RIGHT,
  postcardStyles, type PostcardTheme,
} from './postcard-themes'
import { buildPressPdf } from './press-pdf'
import { layoutPath, type OtFont } from './print-type'

function width(font: OtFont, size: number, text: string) {
  const { box } = layoutPath(font, text, 0, 0, size)
  return Number.isFinite(box.x1) ? box.x2 - box.x1 : 0
}

function wrap(font: OtFont, size: number, text: string, maxWidth: number) {
  const lines: string[] = []
  let line = ''
  for (const word of text.trim().split(/\s+/)) {
    const next = line ? `${line} ${word}` : word
    if (width(font, size, next) <= maxWidth) { line = next; continue }
    if (line) lines.push(line)
    line = ''
    for (const char of word) {
      if (line && width(font, size, line + char) > maxWidth) { lines.push(line); line = '' }
      line += char
    }
  }
  if (line) lines.push(line)
  return lines
}

function fit(font: OtFont, text: string, maxSize: number, minSize: number, maxWidth: number, preferTwo = false) {
  const words = text.trim().split(/\s+/)
  if (preferTwo && words.length > 1) {
    const splits = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(' '), words.slice(i + 1).join(' ')])
    for (let size = maxSize; size >= minSize; size -= 2) {
      const candidates = splits.map(lines => ({ lines, widths: lines.map(line => width(font, size, line)) }))
        .filter(({ widths }) => widths.every(w => w <= maxWidth))
        .sort((a, b) => Math.abs(a.widths[0] - a.widths[1]) - Math.abs(b.widths[0] - b.widths[1]))
      if (candidates.length) return { lines: candidates[0].lines, size, font }
    }
  }
  for (let size = maxSize; size > minSize; size -= 2) {
    if (width(font, size, text) <= maxWidth) return { lines: [text], size, font }
  }
  return { lines: wrap(font, minSize, text, maxWidth), size: minSize, font }
}

function textPath(font: OtFont, size: number, text: string, x: number, top: number, color: string, center = false) {
  const { d, box } = layoutPath(font, text, 0, 0, size)
  if (!d) return ''
  const offset = center ? (box.x2 - box.x1) / 2 : 0
  return `<path d="${d}" fill="${color}" transform="translate(${x - box.x1 - offset} ${top - box.y1})"/>`
}

let suiteSeal: Promise<string> | undefined
async function credit(font: OtFont, x: number, y: number, size: number, color: string) {
  suiteSeal ??= sharp(path.join(process.cwd(), 'public/brand/sparkle-suite-logo-transparent.png'))
    .extract({ left: 39, top: 39, width: 202, height: 202 }).png().toBuffer()
    .then(data => data.toString('base64'))
    .catch(error => { suiteSeal = undefined; throw error })
  return `<image x="${x}" y="${y}" width="${size}" height="${size}" href="data:image/png;base64,${await suiteSeal}"/>`
    + textPath(font, size * .38, 'Sparkle Suite', x + size + 10, y + size * .37, color)
}

const tooFull = () => new ServiceError({
  code: 'POSTCARD_PROOF_TOO_FULL',
  message: 'Postcard text overflows the safe box.',
  userMessage: 'These details need more room on the postcard. Shorten the name in Site settings or turn off a detail and try again.',
  statusCode: 422,
})

export async function renderPostcardFront(input: {
  theme: PostcardTheme
  showTitle: string
  firstName: string
  thankYou: boolean
  frontMessage?: string
  messageSize?: number
  preferTwo?: boolean
}) {
  const { theme } = input
  const message = input.frontMessage || (input.thankYou ? 'Thank You' : '')
  const thankYou = Boolean(message)
  const [fonts, art] = await Promise.all([loadPostcardFonts(theme.id), postcardArt(theme)])
  const color = theme.text_colors
  const space = SAFE_RIGHT - SAFE_LEFT
  const centered = theme.type_align === 'center'
  const right = theme.type_side === 'right'
  const curtain = theme.id === 'neon_butterfly'
  const col = curtain ? Math.floor(.40 * space) : centered ? space - 80 : Math.floor(theme.type_frac * space) - 8
  const x = right ? SAFE_RIGHT - col : curtain ? SAFE_LEFT + Math.floor(.30 * space) : centered ? SAFE_LEFT + 40 : SAFE_LEFT
  const textX = x + (centered ? col / 2 : 0)
  const title = fit(fonts.head, input.showTitle, thankYou ? 96 : 200, thankYou ? 56 : 96, col, input.preferTwo ?? true)
  const thanks = message ? fit(fonts.head, message, input.messageSize ?? 200, 64, col) : null
  const script = input.firstName ? fit(fonts.script, `with ${input.firstName}`, thankYou ? 88 : 120, thankYou ? 52 : 58, col) : null
  const hook = fit(thankYou ? fonts.body : fonts.bold, 'Join the live jewelry show', thankYou ? 36 : theme.type_sizes.hook_px, 36, col)
  const sub = thankYou ? null : fit(fonts.body, 'Show times are posted on the site each week', theme.type_sizes.sub_px, 36, col)
  const blocks: Array<{ text: string; font: OtFont; size: number; y: number; color: string }> = []
  const rules: Array<{ y: number; length: number }> = []
  let y = 0
  function add(block: ReturnType<typeof fit>, fill: string, lineHeight: number, gap: number) {
    for (const text of block.lines) {
      blocks.push({ text, font: block.font, size: block.size, y, color: fill })
      y += Math.floor(block.size * lineHeight)
    }
    y += gap
  }
  if (thanks) {
    add(thanks, color.title, .92, 6)
    rules.push({ y, length: Math.min(180, col / 2) })
    y += 16
  }
  add(title, color.title, .92, 8)
  if (script) add(script, color.script, .95, 14)
  if (!thanks) {
    rules.push({ y, length: Math.min(160, col / 2) })
    y += 18
  }
  add(hook, color.hook, 1.15, 4)
  if (sub) add(sub, color.hook, 1.15, 0)
  const start = SAFE_TOP + (thanks ? 10 : 16)
  const spare = SAFE_BOTTOM - 70 - start - y
  if (spare < 0 && message && !input.messageSize) return renderPostcardFront({ ...input, messageSize: 108 })
  if (spare < 0) throw tooFull()
  const top = start + (spare > 180 ? Math.min(thanks ? 60 : centered ? 80 : 50, Math.floor(spare / (thanks ? 6 : 5))) : 0)
  const panel = theme.panel_scrim
  const scrim = panel ? `<rect x="${x - panel.extra}" y="${top - panel.extra}" width="${col + 2 * panel.extra}" height="${y + 1.7 * panel.extra}" rx="48" fill="rgb(${panel.color.join(',')})" opacity="${panel.strength / 255}" filter="url(#type-panel)"/>` : ''
  const glyphs = blocks.map(block => textPath(block.font, block.size, block.text, textX, top + block.y, block.color, centered)).join('')
  const rule = rules.map(item =>
    `<rect x="${centered ? textX - item.length / 2 : x}" y="${top + item.y}" width="${item.length}" height="4" fill="${color.script}"/>`,
  ).join('')
  const defs = `
    <filter id="text-shadow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur in="SourceAlpha" stdDeviation="6" result="blur"/>
      <feFlood flood-color="#000" flood-opacity=".75"/><feComposite in2="blur" operator="in"/>
      <feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
    ${panel ? `<filter id="type-panel" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${panel.feather}"/></filter>` : ''}`
  const overlay = postcardSvg(
    postcardWash(theme) + scrim + `<g filter="url(#text-shadow)">${glyphs}</g>` + rule
    + await credit(fonts.body, right ? SAFE_RIGHT - 220 : SAFE_LEFT, SAFE_BOTTOM - 52, 48, color.title), defs,
  )
  return sharp(art).composite([{ input: rasterSvg(overlay) }]).removeAlpha().withMetadata({ density: POSTCARD_DPI }).png().toBuffer()
}

export interface PostcardBackInput {
  theme: PostcardTheme
  design: CardQrDesign
  qrUrl: string
  name: string
  email: string
  website: string
  social: { handle: string; platform: string }
  socials?: Array<{ handle: string; platform: string }>
  portrait: Buffer | null
}

export async function renderPostcardBack(input: PostcardBackInput, onWarning?: (warning: string) => void) {
  const { theme, design, portrait } = input
  const { head, body, bold } = await loadPostcardFonts(theme.id)
  const back = theme.text_colors.back
  const { ink, accent, muted, rule } = postcardStyles[theme.id]
  const divider = TRIM_LEFT + Math.floor(.42 * (TRIM_RIGHT - TRIM_LEFT)) + 6
  const col = divider - 28 - SAFE_LEFT
  const mid = SAFE_LEFT + Math.floor(col / 2)
  const maxWidth = col - 8
  const paper = back === '#dce8f5' || back === '#f5e9d6' ? '#fffaf4' : '#fbf6ef'
  const rows = [
    { field: 'email', show: design.fields.email, text: input.email, icon: 'mail' },
    { field: 'website', show: design.fields.website, text: input.website, icon: 'globe' },
    { field: 'textLink', show: design.fields.textLink, text: textLinkLabel(design.textLinkNumber, 'postcard'), icon: 'msg' },
    ...(input.socials ?? [input.social]).map(account => ({
      field: 'social', show: design.fields.social, text: account.handle,
      icon: socialIconName(account.platform), platform: account.platform,
    })),
  ].filter(row => row.show && row.text)
  const name = design.fields.name && input.name ? fit(head, input.name, 54, 36, maxWidth) : null
  const role = wrap(body, 26, 'Live jewelry shows', maxWidth)
  const details = rows.map(row => ({ ...row, lines: wrap(body, 24, row.text, maxWidth - 38) }))
  const times = wrap(body, 36, 'Live show times are posted on the site each week', maxWidth)
  const nameHeight = name ? Math.floor(name.size * .95) * name.lines.length + 4 : 0
  let contactHeight = nameHeight + role.length * 27 + 8 + 12 + 8 + times.length * 41
    + details.reduce((sum, row) => sum + 32 * row.lines.length, 0) + (design.fields.discount ? 32 : 0)
  const top = SAFE_TOP + 8
  const available = SAFE_BOTTOM - 56 - top
  const minimumQrSize = 402
  const minimumPhotoHeight = portrait ? 206 + 14 : 0
  const maxContactHeight = available - minimumPhotoHeight - 20 - 38 - minimumQrSize
  while (contactHeight > maxContactHeight) {
    const social = details.map(row => row.field).lastIndexOf('social')
    const index = social >= 0 ? social : details.findIndex(row => row.field === 'website')
    if (index === -1) break
    const [omitted] = details.splice(index, 1)
    contactHeight -= 32 * omitted.lines.length
    const label = omitted.field === 'website' ? 'website' : socialPlatformLabel('platform' in omitted ? omitted.platform ?? '' : '') || 'social'
    onWarning?.(`Your ${label} line was left off so everything fits.`)
  }
  const photo = portrait ? Math.min(258, Math.max(206, available - contactHeight - 14 - 20 - 38 - minimumQrSize)) : 0
  const photoHeight = photo ? photo + 14 : 0
  const qrSize = Math.min(435, available - photoHeight - contactHeight - 20 - 38)
  if (qrSize < minimumQrSize) throw tooFull()
  let y = top + Math.floor((available - photoHeight - contactHeight - 20 - qrSize - 38) / 2)
  const photoY = y
  let markup = `<rect width="${W}" height="${H}" fill="${back}"/>`
    + postcardSpeckles(theme.id, divider, 70, accent)
    + `<rect x="${divider}" width="${W - divider}" height="${H}" fill="${paper}"/>
      <g transform="translate(${divider})">${postcardSpeckles(theme.id, W - divider, 140, '#e4d6c6')}</g>
      <path d="M${divider} 0v${H}" stroke="${rule}" stroke-width="3"/>`
  if (photo) {
    markup += `<circle cx="${mid}" cy="${y + photo / 2}" r="${photo / 2}" fill="${accent}"/>`
    y += photoHeight
  }
  if (name) {
    for (const line of name.lines) {
      markup += textPath(head, name.size, line, mid, y, accent, true)
      y += Math.floor(name.size * .95)
    }
    y += 4
  }
  for (const line of role) { markup += textPath(body, 26, line, mid, y, muted, true); y += 27 }
  y += 8
  markup += `<rect x="${mid - 32}" y="${y}" width="64" height="3" fill="${accent}"/>`
  y += 12
  for (const row of details) {
    row.lines.forEach((text, index) => {
      const x = mid - (width(body, 24, text) + 38) / 2
      if (index === 0) markup += printContactIcon(row.icon, ink, x, y + 2, 24)
      markup += textPath(body, 24, text, x + 38, y, ink)
      y += 32
    })
  }
  if (design.fields.discount) {
    const label = 'Discount code'
    const textWidth = width(body, 24, label)
    const x = mid - (38 + textWidth + 100) / 2
    markup += printContactIcon('tag', ink, x, y + 2, 24)
      + textPath(body, 24, label, x + 38, y, ink)
      + `<path d="M${x + 48 + textWidth} ${y + 19}h90" stroke="${muted}" stroke-width="2"/>`
    y += 32
  }
  y += 8
  for (const line of times) { markup += textPath(body, 36, line, mid, y, muted, true); y += 41 }
  y += 20
  const qx = mid - Math.floor(qrSize / 2)
  const tile = { x: qx, y, width: qrSize, height: qrSize }
  const qr = cardQrSvg({ url: input.qrUrl, icon: design.qrIcon, dark: qrModuleColor(back, CARD_QR_DARK), width: qrSize - 24 })
  const qrSvg = qr.svg.replace('<svg ', `<svg x="${qx + 12}" y="${y + 12}" `)
  markup += `<rect x="${qx}" y="${y}" width="${qrSize}" height="${qrSize}" rx="22" fill="#fff"/>` + qrSvg
    + textPath(bold, 22, 'Scan to visit the shop', mid, y + qrSize + 12, accent, true)
    + await credit(body, SAFE_LEFT, SAFE_BOTTOM - 48, 40, muted)
  const layers: sharp.OverlayOptions[] = []
  if (portrait) {
    const input = photo === 258 ? portrait : await sharp(portrait).resize(photo - 16).png().toBuffer()
    layers.push({ input, left: mid - Math.floor(photo / 2) + 8, top: photoY + 8 })
  }
  const png = await sharp(rasterSvg(postcardSvg(markup))).composite(layers).removeAlpha().withMetadata({ density: POSTCARD_DPI }).png().toBuffer()
  try {
    await assertFlyerQrDecodes(png, input.qrUrl, tile)
  } catch {
    throw new ServiceError({
      code: 'POSTCARD_QR_DECODE_FAILED',
      message: 'The rendered postcard QR did not decode to the expected short link.',
      userMessage: 'The postcard QR did not scan. Try a different center mark.',
      statusCode: 422,
    })
  }
  return png
}

export function buildPostcardPrintPdf(front: Buffer, back: Buffer) {
  return buildPressPdf({ front, back }, { width: W, height: H, dpi: POSTCARD_DPI, bleed: POSTCARD_BLEED })
}
