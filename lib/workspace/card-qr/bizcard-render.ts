import { socialPlatformLabel } from './bizcard-copy'
// eslint-disable-next-line @typescript-eslint/triple-slash-reference
/// <reference path="./opentype-js.d.ts" />
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { Resvg } from '@resvg/resvg-js'
import { parse as parseFont } from 'opentype.js'
import sharp from 'sharp'
import { buildPressPdf } from './press-pdf'
import { layoutPath, type OtFont } from './print-type'
import { printContactIcon as icon, socialIconName } from './print-contact-icons'
export { BRAND_ICONS, socialIconName } from './print-contact-icons'
import { textLinkLabel, type CardQrIcon } from '@/lib/workspace/card-qr/design'
import { qrModuleColor } from '@/lib/workspace/card-qr/flyer-contrast'
import { BIZCARD_FONT_FILES } from '@/lib/workspace/card-qr/bizcard-font-map'
import { BIZCARD_THEMES, type BizcardKey, type BizcardTheme } from '@/lib/workspace/card-qr/bizcard-themes'
import { resolveCardQrPalette } from '@/lib/workspace/card-qr/palette'
import { CARD_QR_DARK, cardQrSvg } from '@/lib/workspace/card-qr/render'

/** 3.5 x 2 in + 0.125 in bleed each side at 300 dpi. */
export const BIZCARD_W = 1125
export const BIZCARD_H = 675
export const BIZCARD_DPI = 300
export const BIZCARD_BLEED = 37.5
const SAFE = BIZCARD_BLEED + 45 // 0.15 in inside trim
const SX0 = Math.floor(SAFE) + 1
const SY0 = Math.floor(SAFE) + 1
const SX1 = BIZCARD_W - Math.floor(SAFE) - 1
const SY1 = BIZCARD_H - Math.floor(SAFE) - 1
/** 8 pt at 300 dpi. */
const MINPX = 34
const W = BIZCARD_W
const H = BIZCARD_H
export const BIZCARD_SAFE_BOX = { x0: SX0, y0: SY0, x1: SX1, y1: SY1 }
export const BIZCARD_ROLE = 'Independent Bomb Party Representative'
export const BIZCARD_SCAN_LINES = ['SCAN HERE', 'TO ORDER'] as const

const ROOT = path.join(process.cwd(), 'lib', 'workspace', 'card-qr')
const FONT_DIR = path.join(ROOT, 'fonts', 'card')
const PLATE_DIR = path.join(ROOT, 'card-plates')

// ---------- fonts ----------
const fonts = new Map<string, OtFont>()
function font(file: string): OtFont {
  let f = fonts.get(file)
  if (!f) {
    const bytes = readFileSync(path.join(FONT_DIR, file))
    f = parseFont(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)) as unknown as OtFont
    fonts.set(file, f)
  }
  return f
}
interface Face { file: string; size: number }
type Role = 'head' | 'script' | 'body' | 'body600' | 'body700' | 'ownTitle' | 'ownWith'
function face(key: BizcardKey, role: Role, size: number): Face {
  const files = BIZCARD_FONT_FILES[key] as Record<string, string>
  return { file: files[role], size: Math.floor(size) }
}
interface Ink { x1: number; y1: number; x2: number; y2: number }
const inkCache = new Map<string, Ink>()
/** Ink box relative to the pen origin on the baseline (y down). */
function ink(f: Face, text: string): Ink {
  const k = `${f.file}|${f.size}|${text}`
  let b = inkCache.get(k)
  if (!b) {
    const bb = layoutPath(font(f.file), text, 0, 0, f.size).box
    b = Number.isFinite(bb.x1)
      ? { x1: Math.floor(bb.x1), y1: Math.floor(bb.y1), x2: Math.ceil(bb.x2), y2: Math.ceil(bb.y2) }
      : { x1: 0, y1: 0, x2: 0, y2: 0 }
    inkCache.set(k, b)
  }
  return b
}
export function bizcardTextWidth(f: Face, text: string) {
  const b = ink(f, text)
  return b.x2 - b.x1
}
const tw = bizcardTextWidth
function inkHeight(f: Face, text: string) {
  const b = ink(f, text)
  return b.y2 - b.y1
}
function capHeight(f: Face) {
  return -ink(f, 'H').y1
}
/** Path with ink-left at x and the cap top (of 'H') at y. */
function capPath(f: Face, text: string, x: number, y: number) {
  const b = ink(f, text)
  return layoutPath(font(f.file), text, x - b.x1, y + capHeight(f), f.size).d
}
/** Path with its own ink box top-left at x,y. */
function inkPath(f: Face, text: string, x: number, y: number) {
  const b = ink(f, text)
  return layoutPath(font(f.file), text, x - b.x1, y - b.y1, f.size).d
}

// ---------- text fitting (same rules as the approved mock) ----------
function combos(n: number, k: number): number[][] {
  const out: number[][] = []
  const rec = (start: number, acc: number[]) => {
    if (acc.length === k) return void out.push([...acc])
    for (let i = start; i < n; i += 1) rec(i + 1, [...acc, i])
  }
  rec(1, [])
  return out
}
/** Fewest lines that fit, then the most balanced split. */
export function balancedLines(text: string, f: Face, maxWidth: number, maxLines: number) {
  const words = text.split(/\s+/).filter(Boolean)
  for (let n = 1; n <= maxLines && n <= words.length; n += 1) {
    let best: { m: number; lines: string[] } | null = null
    for (const cut of combos(words.length, n - 1)) {
      const idx = [0, ...cut, words.length]
      const lines = Array.from({ length: n }, (_, i) => words.slice(idx[i], idx[i + 1]).join(' '))
      const m = Math.max(...lines.map((l) => tw(f, l)))
      if (m <= maxWidth && (!best || m < best.m)) best = { m, lines }
    }
    if (best) return best.lines
  }
  return null
}
function wrap(text: string, f: Face, width: number) {
  const lines = ['']
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const trial = `${lines[lines.length - 1]} ${word}`.trim()
    if (tw(f, trial) <= width || !lines[lines.length - 1]) lines[lines.length - 1] = trial
    else lines.push(word)
  }
  return lines
}

// ---------- svg helpers ----------
const esc = (v: string) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
function svgDoc(body: string, defs = '') {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs>${defs}</defs>${body}</svg>`
}
function blurFilter(id: string, sd: number) {
  return `<filter id="${id}" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="${sd}"/></filter>`
}
function renderSvg(svg: string) {
  return Buffer.from(new Resvg(svg, { font: { loadSystemFonts: false }, shapeRendering: 2 }).render().asPng())
}
function hexRgb(hex: string) {
  const h = hex.replace('#', '')
  return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16) }
}

// ---------- front ----------
export interface BizcardFrontInput {
  key: BizcardKey
  showTitle: string
  firstName: string
  message?: string
}
export interface BizcardBox { x: number; y: number; x2: number; y2: number }

function frontPlate(key: BizcardKey) {
  return readFileSync(path.join(PLATE_DIR, `${key}.jpg`))
}

function fitVipHeadline(c: BizcardTheme, columnWidth: number) {
  // Scale the postcard's 200 px headline and 180 × 4 px rule to the smaller trim.
  const headline = face(c.key, 'head', 100)
  const f = face(c.key, 'head', Math.min(headline.size, headline.size * columnWidth / tw(headline, 'VIP')))
  const width = tw(f, 'VIP')
  const height = inkHeight(f, 'VIP')
  const ruleWidth = Math.min(105, Math.floor(columnWidth / 2))
  const space = height + 6 + 2 + 10
  return { f, width, height, ruleWidth, space }
}

function vipHeadline(c: BizcardTheme, vip: ReturnType<typeof fitVipHeadline>, y: number, xFor: (width: number) => number) {
  const { f, width, height, ruleWidth } = vip
  const x = xFor(width)
  const ruleX = xFor(ruleWidth)
  const ruleY = y + height + 6
  const d = inkPath(f, 'VIP', x, y)
  return {
    d,
    markup: `<path d="${d}" fill="${c.title}"/><rect x="${ruleX}" y="${ruleY}" width="${ruleWidth}" height="2" fill="${c.script}"/>`,
    box: { x: Math.min(x, ruleX), y, x2: Math.max(x + width, ruleX + ruleWidth), y2: ruleY + 2 },
  }
}

function titleRise(f: Face, line: string) {
  return Math.max(0, -ink(f, line).y1 - capHeight(f))
}

function layoutSharedFront(c: BizcardTheme, show: string, first: string, message = '') {
  const script = first ? `with ${first}` : ''
  let maxw: number
  let maxh: number
  let maxl: number
  if (c.maxw) { maxw = c.maxw; maxh = c.cmaxh ?? 215; maxl = 2 }
  else if (c.align === 'left') { maxw = Math.floor((SX1 - SX0) * (c.tw ?? 0.45)); maxh = SY1 - SY0 - 40; maxl = 3 }
  else if (c.align === 'top') { maxw = SX1 - SX0 - 40; maxh = Math.floor(H * 0.52); maxl = 2 }
  else { maxw = SX1 - SX0 - 140; maxh = c.cmaxh ?? 215; maxl = 2 }
  const vip = message === 'VIP' ? fitVipHeadline(c, maxw) : null
  const spaceBeforeTitle = (f: Face, line: string) => vip ? vip.space + titleRise(f, line) : message ? 48 : 0
  type Fit = { ts: number; tf: Face; tl: string[]; sf: Face; lh: number; gap: number; th: number; block: number; messageSpace: number }
  let found: Fit | null = null
  let last: Fit | null = null
  for (let ts = c.hmax ?? 112; ts > 44; ts -= 2) {
    const tf = face(c.key, 'head', ts)
    const tl = balancedLines(show, tf, maxw, maxl)
    if (!tl) continue
    const sf = face(c.key, 'script', Math.max(Math.floor(ts * 0.82), 60))
    const lh = Math.floor(ts * 1.1)
    const sh = script ? inkHeight(sf, script) : 0
    const gap = script ? Math.floor(ts * 0.16) : 0
    const th = lh * (tl.length - 1) + Math.floor(ts * 0.78)
    const messageSpace = spaceBeforeTitle(tf, tl[0])
    const block = messageSpace + th + gap + sh
    last = { ts, tf, tl, sf, lh, gap, th, block, messageSpace }
    if (block <= maxh && (!script || tw(sf, script) <= maxw)) { found = last; break }
  }
  if (!found) {
    // Title too long for the approved range: smallest size, greedy wrap.
    const ts = 46
    const tf = face(c.key, 'head', ts)
    const tl = (last as Fit | null)?.tl ?? wrap(show, tf, maxw)
    const sf = face(c.key, 'script', 60)
    const lh = Math.floor(ts * 1.1)
    const gap = script ? Math.floor(ts * 0.16) : 0
    const th = lh * (tl.length - 1) + Math.floor(ts * 0.78)
    const messageSpace = spaceBeforeTitle(tf, tl[0])
    found = { ts, tf, tl, sf, lh, gap, th, messageSpace, block: messageSpace + th + gap + (script ? inkHeight(sf, script) : 0) }
  }
  const { block } = found
  let y0: number
  if (c.ytop) y0 = c.ytop + Math.max(0, Math.floor(((c.cmaxh ?? 215) - block) / 2))
  else if (c.align === 'top') y0 = SY0 + 20
  else if (c.align === 'center') y0 = Math.floor((H - block) / 2) - 6
  else y0 = Math.floor((H - block) / 2)
  return { ...found, script, vip, y0: vip ? Math.max(SY0, y0) : y0 }
}

async function sharedFront(c: BizcardTheme, show: string, first: string, message = '') {
  const L = layoutSharedFront(c, show, first, message)
  const layers: sharp.OverlayOptions[] = []
  const plate = frontPlate(c.key)
  if (c.panel) {
    const [op, bl] = c.frost ?? [0.84, 18]
    const box = { x: SX0 + 10, y: L.y0 - 44, x2: SX1 - 10, y2: L.y0 + L.block + 48 }
    const bw = box.x2 - box.x
    const bh = box.y2 - box.y
    const shadow = svgDoc(
      `<rect x="${box.x}" y="${box.y + 6}" width="${bw}" height="${bh}" rx="24" fill="rgb(60,30,10)" fill-opacity="${(90 / 255).toFixed(3)}" filter="url(#ps)"/>`,
      blurFilter('ps', 14),
    )
    layers.push({ input: renderSvg(shadow), left: 0, top: 0 })
    const { r, g, b } = hexRgb(c.panel)
    const frosted = await sharp(plate)
      .extract({ left: box.x, top: box.y, width: bw, height: bh })
      .blur(bl)
      .composite([{ input: { create: { width: bw, height: bh, channels: 4, background: { r, g, b, alpha: op } } } }])
      .png()
      .toBuffer()
    const mask = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${bw}" height="${bh}"><rect width="${bw}" height="${bh}" rx="24" fill="#fff"/></svg>`)
    const rounded = await sharp(frosted).ensureAlpha().composite([{ input: mask, blend: 'dest-in' }]).png().toBuffer()
    layers.push({ input: rounded, left: box.x, top: box.y })
  }
  const boxes: BizcardBox[] = []
  const xFor = (w: number) => (c.align === 'left' ? SX0 + 14 + (c.panel ? 6 : 0) : Math.floor((W - w) / 2))
  let shadows = ''
  let text = ''
  if (L.vip) {
    const headline = vipHeadline(c, L.vip, L.y0, xFor)
    if (c.shadow) shadows += `<path d="${headline.d}" fill="#000" fill-opacity="0.667" filter="url(#ts)"/>`
    text += headline.markup
    boxes.push(headline.box)
  } else if (message) {
    const f = face(c.key, 'body700', 34)
    const width = tw(f, message)
    const x = xFor(width)
    const y = L.y0
    const d = capPath(f, message, x, y)
    if (c.shadow) shadows += '<path d="' + d + '" fill="#000" fill-opacity="0.667" filter="url(#ts)"/>'
    text += '<path d="' + d + '" fill="' + c.title + '"/>'
    boxes.push({ x, y, x2: x + width, y2: y + 34 })
  }
  L.tl.forEach((line, i) => {
    const w = tw(L.tf, line)
    const x = xFor(w)
    const capy = L.y0 + L.messageSpace + i * L.lh
    const d = capPath(L.tf, line, x, capy)
    if (c.shadow) shadows += `<path d="${d}" fill="#000" fill-opacity="0.667" filter="url(#ts)"/>`
    text += `<path d="${d}" fill="${c.title}"/>`
    boxes.push({ x, y: capy, x2: x + w, y2: capy + Math.floor(L.ts * 0.78) })
  })
  if (L.script) {
    const w = tw(L.sf, L.script)
    const x = xFor(w)
    const y = L.y0 + L.messageSpace + L.th + L.gap
    const d = inkPath(L.sf, L.script, x, y)
    if (c.shadow) shadows += `<path d="${d}" fill="#000" fill-opacity="0.667" filter="url(#ts)"/>`
    text += `<path d="${d}" fill="${c.script}"/>`
    boxes.push({ x, y, x2: x + w, y2: y + inkHeight(L.sf, L.script) })
  }
  layers.push({ input: renderSvg(svgDoc(shadows + text, blurFilter('ts', 7))), left: 0, top: 0 })
  const png = await sharp(plate).composite(layers).removeAlpha().png().toBuffer()
  return { png, boxes }
}

const OWN = {
  lindsey: {
    stops: ['#f472d0', '#bd7cff', '#60a5fa'], offsets: [0, 0.52, 1],
    withText: (first: string) => `WITH ${first.toUpperCase()}`, withSize: 46, withColor: '#ffffff', glow: null as string | null,
    lhk: 1.25, start: 118,
  },
  brittany: {
    stops: ['#d4af37', '#eedfaf', '#00d9ff'], offsets: [0, 0.5, 1],
    withText: (first: string) => `with ${first}`, withSize: 64, withColor: '#00d9ff', glow: '#00d9ff' as string | null,
    lhk: 1.08, start: 124,
  },
}

async function ownFront(c: BizcardTheme, show: string, first: string, vipSelected: boolean) {
  const o = OWN[c.own as 'lindsey' | 'brittany']
  const maxw = SX1 - SX0 - 80
  let ts = o.start
  let tl: string[] | null = null
  for (ts = o.start; ts > 86; ts -= 2) {
    tl = balancedLines(show, face(c.key, 'ownTitle', ts), maxw, 1)
    if (tl) break
  }
  if (!tl) {
    for (ts = o.start; ts > 50; ts -= 2) {
      tl = balancedLines(show, face(c.key, 'ownTitle', ts), maxw, 2)
      if (tl && tl.length * ts * o.lhk <= 300) break
    }
    if (!tl) { ts = 52; tl = wrap(show, face(c.key, 'ownTitle', ts), maxw) }
  }
  const f = face(c.key, 'ownTitle', ts)
  const wf = face(c.key, 'ownWith', o.withSize)
  const wtxt = first ? o.withText(first) : ''
  const lh = Math.floor(ts * o.lhk)
  const capH = inkHeight(f, 'H')
  const wcap = inkHeight(wf, 'H')
  const gap = Math.floor(ts * 0.36)
  const block = lh * (tl.length - 1) + capH + (wtxt ? gap + wcap : 0)
  const vip = vipSelected ? fitVipHeadline(c, maxw) : null
  let y = Math.floor((H - block) / 2)
  let defs = blurFilter('sh', 8) + blurFilter('gl', 14)
  let body = ''
  const boxes: BizcardBox[] = []
  if (vip) {
    const messageSpace = vip.space + titleRise(f, tl[0])
    const top = Math.max(SY0, Math.floor((H - block - messageSpace) / 2))
    const headline = vipHeadline(c, vip, top, width => Math.floor((W - width) / 2))
    body += `<path d="${headline.d}" fill="#000" fill-opacity="0.667" filter="url(#sh)"/>${headline.markup}`
    boxes.push(headline.box)
    y = top + messageSpace
  }
  tl.forEach((line, i) => {
    const w = tw(f, line)
    const x = Math.floor((W - w) / 2)
    const d = capPath(f, line, x, y)
    defs += `<linearGradient id="g${i}" gradientUnits="userSpaceOnUse" x1="${x}" y1="0" x2="${x + w}" y2="0">${o.stops
      .map((s, k) => `<stop offset="${o.offsets[k]}" stop-color="${s}"/>`)
      .join('')}</linearGradient>`
    body += `<path d="${d}" fill="#000" fill-opacity="0.667" filter="url(#sh)"/><path d="${d}" fill="url(#g${i})"/>`
    boxes.push({ x, y, x2: x + w, y2: y + capH })
    y += lh
  })
  if (wtxt) {
    y += capH - lh + gap
    const w = tw(wf, wtxt)
    const x = Math.floor((W - w) / 2)
    const d = capPath(wf, wtxt, x, y)
    if (o.glow) body += `<path d="${d}" fill="${o.glow}" fill-opacity="0.55" filter="url(#gl)"/>`
    body += `<path d="${d}" fill="#000" fill-opacity="0.667" filter="url(#sh)"/><path d="${d}" fill="${o.withColor}"/>`
    boxes.push({ x, y, x2: x + w, y2: y + wcap })
  }
  const png = await sharp(frontPlate(c.key))
    .composite([{ input: renderSvg(svgDoc(body, defs)), left: 0, top: 0 }])
    .removeAlpha()
    .png()
    .toBuffer()
  return { png, boxes }
}

export async function renderBizcardFront(input: BizcardFrontInput) {
  const c = BIZCARD_THEMES[input.key]
  const show = input.showTitle.trim() || input.firstName.trim() || 'My Bomb Party Shop'
  const first = input.firstName.trim()
  if (!c.own) return sharedFront(c, show, first, input.message)
  const vip = input.message === 'VIP'
  const front = await ownFront(c, show, first, vip)
  if (vip || !input.message) return front
  const font = face(c.key, 'body700', 34)
  const top = front.boxes.reduce((first, box) => box.y < first.y ? box : first, front.boxes[0])
  const width = tw(font, input.message)
  const useBadge = top.y - 55 < SY0
  const x = useBadge ? SX1 - width - 18 : Math.min(Math.max(SX0, top.x), SX1 - width)
  const y = useBadge ? SY0 + 14 : top.y - 49
  const background = useBadge ? `<rect x="${x - 12}" y="${y - 10}" width="${width + 24}" height="48" rx="12" fill="#34252f"/>` : ''
  const color = useBadge ? '#fffaf4' : c.title
  const markup = background + `<path d="${capPath(font, input.message, x, y)}" fill="${color}"/>`
  const png = await sharp(front.png).composite([{ input: renderSvg(svgDoc(markup)) }]).png().toBuffer()
  return { png, boxes: [...front.boxes, { x, y, x2: x + width, y2: y + 34 }] }
}

// ---------- back ----------
export interface BizcardBackFields {
  name: boolean
  email: boolean
  website: boolean
  textLink: boolean
  social: boolean
  discount: boolean
}
export interface BizcardBackInput {
  key: BizcardKey
  qrUrl: string
  qrIcon: CardQrIcon
  fields: BizcardBackFields
  name: string
  email: string
  website: string
  textLinkNumber: string
  social: string
  /** Platform of the handle; its brand mark replaces the generic @ icon. */
  socialPlatform?: string
  socials?: Array<{ handle: string; platform: string }>
}

export type BizcardFieldId = 'name' | 'role' | 'email' | 'website' | 'text' | 'social' | 'discount'

/** One contact or info block. x is the shared left edge; y increases down the card. */
export interface BizcardFieldBox {
  id: BizcardFieldId
  x: number
  y: number
  x2: number
  y2: number
}

/** QR tile placement on the back, for decode checks, plus each info block. */
export interface BizcardBackLayout {
  tile: { x: number; y: number; size: number }
  fields: BizcardFieldBox[]
}

export function bizcardQrDark(key: BizcardKey) {
  const palette = resolveCardQrPalette({ templateId: 'match-site', appearancePreset: BIZCARD_THEMES[key].qrTheme })
  return qrModuleColor(palette.qrDark, CARD_QR_DARK)
}

/** Rep-facing notes when details had to be wrapped, dropped, or left off to stay at 8 pt. */
export type BizcardWarning = string

/**
 * Never below 34 px (8.2 pt, Minuteman's 8 pt floor). Each info field is its own
 * row. Long email, website, and social values wrap to two lines; if the stack still
 * overflows, the social block is dropped; anything that cannot fit at 8 pt is left
 * off with a warning.
 */
export async function renderBizcardBack(input: BizcardBackInput) {
  const socials = input.fields.social
    ? input.socials ?? (input.social ? [{ handle: input.social, platform: input.socialPlatform ?? '' }] : [])
    : []
  const warnings: string[] = []
  let result = await renderBackAttempt(input, socials)
  for (let remaining = socials.length; result.overflow && remaining > 0; remaining -= 1) {
    const label = socialPlatformLabel(socials[remaining - 1].platform)
    warnings.push(label && input.socials
      ? 'Your ' + label + ' line was left off the card so everything else stays readable.'
      : 'Your social handle was left off the card so everything else stays readable.')
    result = await renderBackAttempt(input, socials.slice(0, remaining - 1))
  }
  result.warnings.unshift(...warnings)
  return finishBack(result)
}

function finishBack(r: Awaited<ReturnType<typeof renderBackAttempt>>) {
  if (r.overflow) r.warnings.push('Some details are too long for the card. Turn one off so the rest stay readable.')
  return { png: r.png, layout: r.layout, info: r.info, warnings: r.warnings, overflow: r.overflow }
}

async function renderBackAttempt(input: BizcardBackInput, socials: NonNullable<BizcardBackInput['socials']>) {
  const warnings: BizcardWarning[] = []
  const c = BIZCARD_THEMES[input.key]
  const k = input.key
  const BODY = (s: number, w: 'body' | 'body600' | 'body700' = 'body') => face(k, w, s)
  const HEAD = (s: number) => face(k, 'head', s)
  const textLine = input.fields.textLink ? textLinkLabel(input.textLinkNumber, 'card') : ''
  const fields = {
    name: input.fields.name && Boolean(input.name),
    email: input.fields.email && Boolean(input.email),
    web: input.fields.website && Boolean(input.website),
    phone: Boolean(textLine),
    code: input.fields.discount,
  }
  const n = [fields.email, fields.web, fields.phone, fields.code].filter(Boolean).length + socials.length
  const tile = n <= 3 ? 356 : 330
  const capf = BODY(36, 'body700')
  const caplh = 42
  const capH = 2 * caplh
  const lw = tile
  const tx = SX0
  const ty = Math.floor((H - (tile + 18 + capH)) / 2)
  let out = `<rect width="${W}" height="${H}" fill="${c.back}"/>`
  if (c.backGradient) {
    const [from, middle, to] = c.backGradient
    if (![from, middle, to].every((color) => /^#[0-9a-f]{6}$/i.test(color))) throw new Error('Card gradient stops must be six-digit hex colors.')
    // Matches CSS linear-gradient(105deg, from, middle 55%, to) on this canvas.
    out = `<defs><linearGradient id="card-back-gradient" gradientUnits="userSpaceOnUse" x1="-48" y1="174" x2="1173" y2="501"><stop stop-color="${from}"/><stop offset=".55" stop-color="${middle}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#card-back-gradient)"/>`
  }
  out += `<rect x="${tx}" y="${ty}" width="${tile}" height="${tile}" rx="28" fill="#ffffff"/>`
  const qs = tile - 10
  const qr = cardQrSvg({ url: input.qrUrl, icon: input.qrIcon, dark: bizcardQrDark(k), width: qs, gradient: c.qrGradient })
  out += qr.svg.replace('<svg ', `<svg x="${tx + 5}" y="${ty + 5}" `)
  let y = ty + tile + 18
  for (const l of BIZCARD_SCAN_LINES) {
    out += `<path d="${capPath(capf, l, tx + Math.floor((tile - tw(capf, l)) / 2), y)}" fill="${c.name}"/>`
    y += caplh
  }
  const rx = SX0 + lw + 22
  out += `<rect x="${rx - 1}" y="${SY0 + 24}" width="3" height="${SY1 - SY0 - 48}" fill="${c.rule}"/>`
  const X0 = rx + 22
  const CW = SX1 - X0
  let ns = Math.floor((n <= 3 ? 66 : 62) * (c.nscale ?? 1))
  while (input.name && tw(HEAD(ns), input.name) > CW && ns > 50) ns -= 1
  const body = n <= 3 ? 38 : 34
  const ic = Math.floor(body * 0.9)
  const icg = Math.floor(body * 0.32)
  type Item = {
    kind: 'row' | 'rule' | 'code'
    h: number
    draw?: (y: number) => void
    bounds?: (y: number) => BizcardFieldBox
  }
  const items: Item[] = []
  const block = (id: BizcardFieldId, h: number, x2: number) => (yy: number): BizcardFieldBox => ({
    id, x: X0, y: yy - 1, x2, y2: yy + h,
  })
  if (fields.name) {
    let nf = HEAD(ns)
    while (tw(nf, input.name) > CW && nf.size > MINPX) nf = HEAD(nf.size - 1)
    let nameLines = [input.name]
    if (tw(nf, input.name) > CW) {
      // Two lines by words at the largest size that fits; never under 8 pt.
      nameLines = []
      for (let s2 = ns; s2 >= MINPX && !nameLines.length; s2 -= 1) {
        const l = balancedLines(input.name, HEAD(s2), CW, 2)
        if (l) { nameLines = l; nf = HEAD(s2) }
      }
    }
    if (!nameLines.length) {
      warnings.push('Your name is too long for the card at a readable size, so it was left off.')
    } else {
      const nlh = Math.floor(nf.size * 1.1)
      const h = Math.floor(ns * 0.98) + nlh * (nameLines.length - 1)
      const x2 = X0 + Math.max(...nameLines.map((l) => tw(nf, l)))
      items.push({
        kind: 'row',
        h,
        bounds: block('name', h, x2),
        draw: (yy) => nameLines.forEach((l, i) => { out += `<path d="${capPath(nf, l, X0, yy + 2 + i * nlh)}" fill="${c.name}"/>` }),
      })
    }
    const rf = BODY(n > 3 ? MINPX : 37)
    const rl = wrap(BIZCARD_ROLE, rf, CW)
    const rlh = Math.floor(rf.size * 1.22)
    const rh = rlh * (rl.length - 1) + Math.floor(rf.size * 0.9)
    items.push({
      kind: 'row',
      h: rh,
      bounds: block('role', rh, X0 + Math.max(...rl.map((l) => tw(rf, l)))),
      draw: (yy) => rl.forEach((l, i) => { out += `<path d="${capPath(rf, l, X0, yy + i * rlh + 4)}" fill="${c.sub}"/>` }),
    })
    items.push({ kind: 'rule', h: 0 })
  }
  const bf = BODY(body)
  const rowh = body
  const line = (yy: number, ico: string, txt: string, x = X0, f = bf) => {
    out += icon(ico, c.name, x, yy + Math.floor((rowh - ic) / 2) - 1, ic)
    out += `<path d="${capPath(f, txt, x + ic + icg, yy + Math.floor((rowh - Math.floor(f.size * 0.72)) / 2))}" fill="${c.ink}"/>`
  }
  const fitf = (txt: string, avail: number) => {
    let s = body
    while (s > MINPX && ic + icg + tw(BODY(s), txt) > avail) s -= 1
    return BODY(s)
  }
  const fits = (txt: string, f: Face) => ic + icg + tw(f, txt) <= CW
  /**
   * One line at body..34 px, else two lines. Email and website break before @ or
   * after . - _ /. A social handle with no break character splits near the middle.
   */
  const wrapRow = (txt: string, midpoint = false): { f: Face; lines: string[] } | null => {
    const one = fitf(txt, CW)
    if (fits(txt, one)) return { f: one, lines: [txt] }
    for (let s2 = body; s2 >= MINPX; s2 -= 1) {
      const f = BODY(s2)
      let best = null as { m: number; lines: string[] } | null
      const consider = (a: string, b: string) => {
        if (!a || !b || !fits(a, f) || !fits(b, f)) return
        const m = Math.max(tw(f, a), tw(f, b))
        if (!best || m < best.m) best = { m, lines: [a, b] }
      }
      for (let i = 1; i < txt.length; i += 1) {
        // Break before @ or after . - _ /
        if (!(txt[i] === '@' || '.-_/'.includes(txt[i - 1]))) continue
        consider(txt.slice(0, i), txt.slice(i))
      }
      if (!best && midpoint) {
        const start = Math.max(2, Math.floor(txt.length * 0.4))
        const end = Math.min(txt.length - 2, Math.ceil(txt.length * 0.6))
        for (let i = start; i <= end; i += 1) consider(txt.slice(0, i), txt.slice(i))
      }
      if (best) return { f, lines: best.lines }
    }
    return null
  }
  const addWrapped = (id: BizcardFieldId, txt: string, ico: string, label: string, midpoint = false) => {
    const w = wrapRow(txt, midpoint)
    if (!w) {
      warnings.push(`Your ${label} is too long for the card at a readable size, so it was left off.`)
      return
    }
    const lh = Math.floor(w.f.size * 1.18)
    const h = rowh + lh * (w.lines.length - 1)
    const x2 = X0 + ic + icg + Math.max(...w.lines.map((l) => tw(w.f, l)))
    items.push({
      kind: 'row',
      h,
      bounds: block(id, h, x2),
      draw: (yy) => {
        line(yy, ico, w.lines[0], X0, w.f)
        for (let i = 1; i < w.lines.length; i += 1) {
          out += `<path d="${capPath(w.f, w.lines[i], X0 + ic + icg, yy + i * lh + Math.floor((rowh - Math.floor(w.f.size * 0.72)) / 2))}" fill="${c.ink}"/>`
        }
      },
    })
  }
  if (fields.email) addWrapped('email', input.email, 'mail', 'email')
  if (fields.web) addWrapped('website', input.website, 'globe', 'website')
  if (fields.phone) addWrapped('text', textLine, 'msg', 'text-to-link number')
  for (const account of socials) addWrapped('social', account.handle, socialIconName(account.platform), 'social handle', true)
  const CODEH = 78
  if (fields.code) {
    items.push({
      kind: 'code',
      h: CODEH,
      bounds: block('discount', CODEH, SX1 - 4),
      draw: (yy) => {
        const lf = BODY(body)
        const lab = 'Discount code'
        const x = X0 + ic + icg
        const ly = yy + CODEH - 3
        const capTop = ly - 6 - Math.floor(body * 0.72)
        out += icon('tag', c.name, X0, capTop + Math.floor((Math.floor(body * 0.72) - ic) / 2), ic)
        out += `<path d="${capPath(lf, lab, x, capTop)}" fill="${c.sub}"/>`
        const lx = x + tw(lf, lab) + 16
        out += `<rect x="${lx}" y="${ly - 1}" width="${SX1 - 4 - lx}" height="2" fill="${c.sub}"/>`
      },
    })
  }
  const EXTRA = fields.code ? 10 : 0
  const hasRule = items.some((i) => i.kind === 'rule')
  const nb = items.filter((i) => i.kind !== 'rule').length
  const avail = SY1 - SY0 - 14 - EXTRA
  let gap = 30
  let ruleSp = 42
  let total = 0
  for (gap = 30; gap > 9; gap -= 1) {
    ruleSp = gap + 12
    total = items.reduce((s, i) => s + (i.kind === 'rule' ? 0 : i.h), 0) + gap * (nb - 1 - (hasRule ? 1 : 0)) + (hasRule ? 2 * ruleSp : 0) + EXTRA
    if (total <= avail) break
  }
  if (gap === 9) gap = 10
  y = Math.floor((H - total) / 2)
  let prev: Item['kind'] | null = null
  const placed: BizcardFieldBox[] = []
  for (const item of items) {
    if (item.kind === 'rule') {
      y += ruleSp
      out += `<rect x="${X0}" y="${y - 1}" width="70" height="3" fill="${c.name}"/>`
      y += ruleSp
      prev = 'rule'
      continue
    }
    if (prev && prev !== 'rule') y += gap + (item.kind === 'code' ? EXTRA : 0)
    if (item.bounds) placed.push(item.bounds(y))
    item.draw?.(y)
    y += item.h
    prev = item.kind
  }
  const overflow = total > avail
  const png = await sharp(renderSvg(svgDoc(out))).removeAlpha().png().toBuffer()
  const layout: BizcardBackLayout = { tile: { x: tx, y: ty, size: tile }, fields: placed }
  return { png, layout, overflow, warnings, info: { total, avail: SY1 - SY0, gap, nameSize: ns, body, tile } }
}

export function buildBizcardPrintPdf(input: { front: Buffer; back: Buffer }) {
  return buildPressPdf(input, { width: W, height: H, dpi: BIZCARD_DPI, bleed: BIZCARD_BLEED })
}

export { BIZCARD_RICH_BLACK_MAX_RGB, BIZCARD_TAC_LIMIT, toPressCmyk } from './press-pdf'
export { esc as escapeBizcardXml }
