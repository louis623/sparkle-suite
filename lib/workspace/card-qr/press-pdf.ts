import { deflateSync } from 'node:zlib'
import sharp from 'sharp'

// ---------- print PDF ----------
/** 0.25 in slug around the bleed for crop marks. */
const SLUG = 75

type PressSize = { width: number; height: number; dpi: number; bleed: number }

function pdfPage(imgName: string, { width: W, height: H, dpi, bleed }: PressSize) {
  const pw = ((W + 2 * SLUG) * 72) / dpi
  const ph = ((H + 2 * SLUG) * 72) / dpi
  const pt = (px: number) => (px * 72) / dpi
  const iw = pt(W)
  const ih = pt(H)
  const s = pt(SLUG)
  const t0 = pt(SLUG + bleed)
  const tx1 = pt(SLUG + W - bleed)
  const ty1 = pt(SLUG + H - bleed)
  const gapPt = pt(12)
  const marks: string[] = []
  // PDF y runs up from the bottom.
  const Y = (v: number) => ph - v
  for (const x of [t0, tx1]) {
    marks.push(`${x.toFixed(2)} ${Y(0).toFixed(2)} m ${x.toFixed(2)} ${Y(s - gapPt).toFixed(2)} l S`)
    marks.push(`${x.toFixed(2)} ${Y(ph - s + gapPt).toFixed(2)} m ${x.toFixed(2)} ${Y(ph).toFixed(2)} l S`)
  }
  for (const y of [t0, ty1]) {
    marks.push(`0 ${Y(y).toFixed(2)} m ${(s - gapPt).toFixed(2)} ${Y(y).toFixed(2)} l S`)
    marks.push(`${(pw - s + gapPt).toFixed(2)} ${Y(y).toFixed(2)} m ${pw.toFixed(2)} ${Y(y).toFixed(2)} l S`)
  }
  const content = [
    'q',
    `${iw.toFixed(3)} 0 0 ${ih.toFixed(3)} ${s.toFixed(3)} ${s.toFixed(3)} cm`,
    `/${imgName} Do`,
    'Q',
    '0 0 0 1 K 0.25 w',
    ...marks,
  ].join('\n')
  return {
    pw, ph, content,
    bleed: [s, s, s + iw, s + ih],
    trim: [t0, Y(ty1), tx1, Y(t0)],
  }
}

/** Source pixels this dark print as rich black (Minuteman: 100/100/100/100). */
export const BIZCARD_RICH_BLACK_MAX_RGB = 24
/** Total ink cap for everything else, in percent. */
export const BIZCARD_TAC_LIMIT = 300

/**
 * sRGB -> CMYK for press. Near-black becomes 100/100/100/100; every other pixel is
 * held to 300% total ink by pulling C, M and Y down evenly (K is kept for detail).
 */
export async function toPressCmyk(png: Buffer) {
  const rgb = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  const cmyk = await sharp(png).removeAlpha().toColourspace('cmyk').raw().toBuffer({ resolveWithObject: true })
  const src = rgb.data
  const d = Buffer.from(cmyk.data)
  const cap = (BIZCARD_TAC_LIMIT / 100) * 255
  for (let i = 0, j = 0; i < src.length; i += 3, j += 4) {
    if (src[i] <= BIZCARD_RICH_BLACK_MAX_RGB && src[i + 1] <= BIZCARD_RICH_BLACK_MAX_RGB && src[i + 2] <= BIZCARD_RICH_BLACK_MAX_RGB) {
      d[j] = 255; d[j + 1] = 255; d[j + 2] = 255; d[j + 3] = 255
      continue
    }
    const total = d[j] + d[j + 1] + d[j + 2] + d[j + 3]
    if (total > cap) {
      const cmy = d[j] + d[j + 1] + d[j + 2]
      const f = Math.max(0, (cap - d[j + 3]) / cmy)
      d[j] = Math.floor(d[j] * f); d[j + 1] = Math.floor(d[j + 1] * f); d[j + 2] = Math.floor(d[j + 2] * f)
    }
  }
  return { data: d, width: cmyk.info.width, height: cmyk.info.height }
}

/** Lossless DeviceCMYK plate (Flate), so rich black and the ink cap land exactly as computed. */
async function pressPlate(png: Buffer) {
  const c = await toPressCmyk(png)
  return deflateSync(c.data, { level: 9 })
}

/** Two-page CMYK print PDF: front, back. Trim/Bleed boxes plus crop marks; no text in the file. */
export async function buildPressPdf(input: { front: Buffer; back: Buffer }, size: PressSize) {
  const jpegs = [await pressPlate(input.front), await pressPlate(input.back)]
  const pages = [pdfPage('Im0', size), pdfPage('Im1', size)]
  const objects: Buffer[] = []
  const add = (b: Buffer | string) => { objects.push(typeof b === 'string' ? Buffer.from(b, 'latin1') : b); return objects.length }
  // 1 catalog, 2 pages, 3 font, then per page: image, content, page
  add('<< /Type /Catalog /Pages 2 0 R >>')
  add('') // placeholder for pages
  add('<< /Producer (Sparkle Suite) >>') // object 3 kept so numbering stays stable
  const kids: number[] = []
  pages.forEach((p, i) => {
    const jpg = jpegs[i]
    // Raw ink values (0 = none, 255 = 100%), deflated.
    const img = add(Buffer.concat([
      Buffer.from(`<< /Type /XObject /Subtype /Image /Width ${size.width} /Height ${size.height} /ColorSpace /DeviceCMYK /BitsPerComponent 8 /Filter /FlateDecode /Length ${jpg.length} >>\nstream\n`, 'latin1'),
      jpg,
      Buffer.from('\nendstream', 'latin1'),
    ]))
    const content = add(`<< /Length ${Buffer.byteLength(p.content, 'latin1')} >>\nstream\n${p.content}\nendstream`)
    const box = (a: number[]) => `[${a.map((v) => v.toFixed(3)).join(' ')}]`
    kids.push(add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${p.pw.toFixed(3)} ${p.ph.toFixed(3)}] /BleedBox ${box(p.bleed)} /TrimBox ${box(p.trim)} /Resources << /XObject << /Im${i} ${img} 0 R >> >> /Contents ${content} 0 R >>`))
  })
  objects[1] = Buffer.from(`<< /Type /Pages /Kids [${kids.map((k) => `${k} 0 R`).join(' ')}] /Count ${kids.length} >>`, 'latin1')
  const chunks: Buffer[] = [Buffer.from('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n', 'latin1')]
  const offsets: number[] = []
  let pos = chunks[0].length
  objects.forEach((o, i) => {
    offsets.push(pos)
    const b = Buffer.concat([Buffer.from(`${i + 1} 0 obj\n`, 'latin1'), o, Buffer.from('\nendobj\n', 'latin1')])
    chunks.push(b)
    pos += b.length
  })
  const xref = [`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`, ...offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`)].join('')
  chunks.push(Buffer.from(`${xref}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${pos}\n%%EOF\n`, 'latin1'))
  return Buffer.concat(chunks)
}

