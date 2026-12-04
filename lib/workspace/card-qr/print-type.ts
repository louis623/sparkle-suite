interface OtCommand { type: string; x?: number; y?: number; x1?: number; y1?: number; x2?: number; y2?: number }
interface OtPath {
  commands: OtCommand[]
  getBoundingBox(): { x1: number; y1: number; x2: number; y2: number }
}
interface OtGlyph {
  index: number
  advanceWidth?: number
  getPath(x: number, y: number, size: number): OtPath
}
export interface OtFont {
  unitsPerEm: number
  charToGlyph(char: string): OtGlyph
  getKerningValue(left: OtGlyph, right: OtGlyph): number
}
const n2 = (v: number | undefined) => (Number.isFinite(v) ? (v as number).toFixed(2) : '0')
/** Own serializer: opentype.js toPathData can emit NaN when it optimizes. */
function pathData(commands: OtCommand[]) {
  let d = ''
  for (const c of commands) {
    if (c.type === 'M' || c.type === 'L') d += `${c.type}${n2(c.x)} ${n2(c.y)}`
    else if (c.type === 'Q') d += `Q${n2(c.x1)} ${n2(c.y1)} ${n2(c.x)} ${n2(c.y)}`
    else if (c.type === 'C') d += `C${n2(c.x1)} ${n2(c.y1)} ${n2(c.x2)} ${n2(c.y2)} ${n2(c.x)} ${n2(c.y)}`
    else if (c.type === 'Z') d += 'Z'
  }
  return d
}
/** Simple left-to-right layout with pair kerning (no GSUB, which opentype.js can't run on every font). */
export function layoutPath(f: OtFont, text: string, x: number, y: number, size: number) {
  const scale = size / f.unitsPerEm
  let pen = x
  let d = ''
  const box = { x1: Infinity, y1: Infinity, x2: -Infinity, y2: -Infinity }
  let prev: OtGlyph | null = null
  for (const ch of text) {
    const g = f.charToGlyph(ch)
    if (prev) {
      try {
        const kern = Number(f.getKerningValue(prev, g))
        if (Number.isFinite(kern)) pen += kern * scale
      } catch { /* no kerning data */ }
    }
    const p = g.getPath(pen, y, size)
    const pd = pathData(p.commands)
    if (pd) {
      d += pd
      const b = p.getBoundingBox()
      if (Number.isFinite(b.x1)) {
        box.x1 = Math.min(box.x1, b.x1); box.y1 = Math.min(box.y1, b.y1)
        box.x2 = Math.max(box.x2, b.x2); box.y2 = Math.max(box.y2, b.y2)
      }
    }
    const adv = Number(g.advanceWidth)
    pen += (Number.isFinite(adv) ? adv : 0) * scale
    prev = g
  }
  return { d, box }
}
