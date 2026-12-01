import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { parse } from 'opentype.js'
import { ServiceError } from '@/lib/services/errors'
import type { OtFont } from './print-type'

const CSS_URL = 'https://api.fontshare.com/v2/css?f[]=sharpie@400,500,600,700&f[]=ranade@400,500,600,700&display=swap'
type Face = { family: 'Sharpie' | 'Ranade'; weight: number; url: string }

// Official TTF sources from the Fontshare CSS. URLs only, for a cold start when the CSS API is unavailable.
const CDN = 'https://cdn.fontshare.com/wf/'
const officialFallback: Face[] = [
  { family: 'Sharpie', weight: 400, url: CDN + 'LCVGQ32RKOGWKQCVQA4FSUCLBTK7B4OO/SRMMO5FG7SLD73FT36IHBHOVAWDIUB4T/FZPYHU7WM7VKJ2XCLFZEY4VBQYEXEWMU.ttf' },
  { family: 'Sharpie', weight: 700, url: CDN + 'PIAXUBBFI5TB5V7M6HLDUAHSATPQWSW4/XQHPNLNTXL624THLGR3NLZN3VZPPG2ZS/XKISSNYMTTK6MXKC6X5YIAZNIHJUMZ2M.ttf' },
  { family: 'Ranade', weight: 500, url: CDN + 'L2AEEUUCQUY3W76W527KO7I3IN7WDYKB/BLGYO6PMF754OJLYL5JD33PPYVDHNGZ5/7BXN3ORLQXOR6A3D5ZRM4EDMGISGKSZ2.ttf' },
  { family: 'Ranade', weight: 700, url: CDN + 'ITSXUDO4IWX6YYU2XBSXOPG7LUR2PVYM/3EDCKJF5I5VL64ADFO7DBMCCYZ2CJC27/SK34EB5SQXXEEW5G524TDELGL3JO5HHF.ttf' },
]

function fontshareFaces(css: string): Face[] {
  return [...css.matchAll(/@font-face\s*\{([^}]+)\}/gi)].flatMap(([, rule]) => {
    const family = /font-family:\s*['"]?(Sharpie|Ranade)['"]?\s*;/.exec(rule)?.[1] as Face['family'] | undefined
    const weight = Number(/font-weight:\s*(\d+)\s*;/.exec(rule)?.[1])
    const url = /url\(["']?((?:https:)?\/\/cdn\.fontshare\.com\/wf\/[\w/.-]+\.ttf)["']?\)\s*format\(["']truetype["']\)/i.exec(rule)?.[1]
    if (!family || !weight || !url || /font-style:\s*italic/i.test(rule)) return []
    return [{ family, weight, url: new URL(url, CSS_URL).href }]
  })
}

export interface PostcardFonts {
  head: OtFont
  script: OtFont
  body: OtFont
  bold: OtFont
}

function parsePrintFont(bytes: ArrayBuffer) {
  return parse(bytes) as unknown as OtFont
}

export async function fetchRoseQuartzFonts(fetcher: typeof fetch = fetch): Promise<PostcardFonts> {
  const request = async (url: string) => {
    const response = await fetcher(url, { cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(5000) })
    if (!response.ok) throw new Error('Fontshare request failed')
    return response
  }
  const load = async (faces: Face[]) => {
    const font = async (family: Face['family'], weight: number) => {
      const face = faces.filter(item => item.family === family)
        .sort((a, b) => Math.abs(a.weight - weight) - Math.abs(b.weight - weight))[0]
      if (!face) throw new Error(`Missing ${family} TTF`)
      return parsePrintFont(await (await request(face.url)).arrayBuffer())
    }
    const [head, script, body, bold] = await Promise.all([
      font('Sharpie', 700), font('Sharpie', 400), font('Ranade', 500), font('Ranade', 700),
    ])
    return { head, script, body, bold }
  }

  try {
    return await load(fontshareFaces(await (await request(CSS_URL)).text()))
  } catch {
    try {
      return await load(officialFallback)
    } catch {
      throw new ServiceError({
        code: 'POSTCARD_FONTS_UNAVAILABLE',
        message: 'Official Rose Quartz fonts could not be loaded.',
        userMessage: 'Rose Quartz needs Sharpie and Ranade from Fontshare. Try making your postcard again in a moment.',
        statusCode: 503,
      })
    }
  }
}

const dm = ['card/DMSansopsz-wght-opsz40-wght500.ttf', 'card/DMSansopsz-wght-opsz40-wght700.ttf'] as const
const playfair = ['card/PlayfairDisplaywght-wght600.ttf', 'card/PlayfairDisplay-Italic-VariableFont_wght-wght500.ttf', ...dm] as const
const vibes = 'great-vibes/GreatVibes-Regular.ttf'
const italiana = 'italiana/Italiana-Regular.ttf'
const baskervville = 'baskervville/Baskervville-Regular.ttf'
const workshop = 'cormorant-garamond/bold/CormorantGaramond-Bold.ttf'
const fontFiles: Record<string, readonly [string, string, string, string]> = {
  amethyst: [italiana, italiana, 'card/Interopsz-wght-opsz27-wght450.ttf', 'card/Interopsz-wght-opsz27-wght700.ttf'],
  macies_christmas_globe: [baskervville, baskervville, 'source-sans-3/SourceSans3-Regular.ttf', 'source-sans-3/bold/SourceSans3-Bold.ttf'],
  gilded_autumn: ['card/PlayfairDisplaywght-wght500.ttf', playfair[1], ...dm],
  sparkle_suite_morganite: ['card/PlayfairDisplaywght-wght500.ttf', playfair[1], ...dm],
  silver_bells: [vibes, vibes, ...dm],
  christmas_jewelry_workshop: [workshop, workshop, ...dm],
  halloween_pumpkin_cat: ['card/Gelasiowght-wght600.ttf', 'card/Gelasio-Italic-wght500.ttf', 'card/Arimowght-wght400.ttf', 'card/Arimowght-wght700.ttf'],
  emerald_garden: [vibes, vibes, 'lato/Lato-Regular.ttf', 'lato/bold/Lato-Bold.ttf'],
  velvet: ['card/Bitterwght-Weig600.ttf', 'card/Bitter-Italic-VariableFont_wght-Weig500.ttf', 'card/Archivowdth-wght-Weig500-Widt100.ttf', 'card/Archivowdth-wght-Weig700-Widt100.ttf'],
  alpine_opal: ['card/Pacifico-Regular.ttf', 'card/Pacifico-Regular.ttf', ...dm],
}

const localFonts = new Map<string, Promise<OtFont>>()
function readLocalFont(file: string) {
  let font = localFonts.get(file)
  if (!font) {
    font = readFile(path.join(process.cwd(), 'lib/workspace/card-qr/fonts', file))
      .then(bytes => parsePrintFont(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)))
      .catch(error => { localFonts.delete(file); throw error })
    localFonts.set(file, font)
  }
  return font
}

let roseQuartz: Promise<PostcardFonts> | undefined
export async function loadPostcardFonts(themeId: string): Promise<PostcardFonts> {
  if (themeId === 'rose_quartz') {
    return roseQuartz ??= fetchRoseQuartzFonts().catch(error => { roseQuartz = undefined; throw error })
  }
  const [head, script, body, bold] = await Promise.all((fontFiles[themeId] ?? playfair).map(readLocalFont))
  return { head, script, body, bold }
}
