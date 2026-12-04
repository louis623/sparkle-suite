import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'
import { describe, expect, it } from 'vitest'

import {
  DEFAULT_CARD_QR_DESIGN,
  cleanTextLinkNumber,
  parseCardQrDesign,
} from '@/lib/workspace/card-qr/design'
import { decodeFlyerQr } from '@/lib/workspace/card-qr/flyer-decode'
import { BIZCARD_FONT_FILES } from '@/lib/workspace/card-qr/bizcard-font-map'
import {
  BIZCARD_H,
  BIZCARD_SAFE_BOX,
  BIZCARD_W,
  buildBizcardPrintPdf,
  renderBizcardBack,
  renderBizcardFront,
} from '@/lib/workspace/card-qr/bizcard-render'
import {
  BIZCARD_SHARED_THEMES,
  BIZCARD_THEMES,
  resolveBizcard,
  type BizcardKey,
} from '@/lib/workspace/card-qr/bizcard-themes'
import { bizcardName, bizcardSocial, bizcardSocialHandle, bizcardSocialHint, bizcardWebsite, printSocialAccounts } from '@/lib/workspace/card-qr/bizcard-copy'
import { CARD_QR_SHARED_FLYER_THEMES, flyerTextLinkLine } from '@/lib/workspace/card-qr/flyer-copy'

const URL = 'https://sparkle-suite-smoke.vercel.app/q/1aWLyw'
const KEYS = Object.keys(BIZCARD_THEMES) as BizcardKey[]
const ALL = { name: true, email: true, website: true, textLink: true, social: true, discount: true }
const REP = {
  name: 'Louis Chapman',
  email: 'louis@dudesfizzfest.com',
  website: 'dudesfizzfest.com',
  textLinkNumber: '(555) 201-4410',
  social: '@dudesfizzfest',
}

const text0 = (b: Buffer) => b.toString('latin1')
function inside(box: { x: number; y: number; x2: number; y2: number }) {
  return box.x >= BIZCARD_SAFE_BOX.x0 - 1 && box.x2 <= BIZCARD_SAFE_BOX.x1 + 1 && box.y >= BIZCARD_SAFE_BOX.y0 - 1 && box.y2 <= BIZCARD_SAFE_BOX.y1 + 1
}

describe('business card themes', () => {
  it('covers every shared flyer theme plus the five approved custom designs', () => {
    for (const theme of CARD_QR_SHARED_FLYER_THEMES) expect(BIZCARD_SHARED_THEMES[theme]).toBeTruthy()
    expect(KEYS).toHaveLength(CARD_QR_SHARED_FLYER_THEMES.length + 5)
    for (const key of KEYS) {
      expect(existsSync(path.join(process.cwd(), 'lib/workspace/card-qr/card-plates', `${key}.jpg`))).toBe(true)
      for (const file of Object.values(BIZCARD_FONT_FILES[key])) {
        expect(existsSync(path.join(process.cwd(), 'lib/workspace/card-qr/fonts/card', file))).toBe(true)
      }
    }
  })

  it('routes custom reps by site, whatever skin they run, and holds Heather', () => {
    expect(resolveBizcard({ appearancePreset: 'halloween_pumpkin_witch', publicSiteSlug: 'milehighfizz' })).toMatchObject({ status: 'ready', key: 'custom-lindsey' })
    expect(resolveBizcard({ appearancePreset: 'halloween_pumpkin_cat', customDomain: 'www.brittwithbling.com' })).toMatchObject({ status: 'ready', key: 'custom-brittany' })
    expect(resolveBizcard({ appearancePreset: 'gnome_garden', publicSiteSlug: 'goforthebling' })).toMatchObject({ key: 'custom-kim', fullName: 'Kim Goforth' })
    expect(resolveBizcard({ appearancePreset: 'neon_butterfly' })).toMatchObject({ key: 'custom-kelly' })
    expect(resolveBizcard({ appearancePreset: 'amethyst', publicSiteSlug: 'blingkitchen' })).toEqual({ status: 'being_built' })
    expect(resolveBizcard({ appearancePreset: 'black_diamond', publicSiteSlug: 'someone' })).toEqual({ status: 'being_built' })
    expect(resolveBizcard({ appearancePreset: 'sparkle_suite_morganite' })).toMatchObject({ key: 'morganite' })
    expect(resolveBizcard({ appearancePreset: 'rose_quartz' })).toEqual({ status: 'unknown_theme' })
  })
})

describe('text-to-link number', () => {
  it('is typed by the rep, cleaned, and never invented', () => {
    expect(DEFAULT_CARD_QR_DESIGN.textLinkNumber).toBe('')
    expect(cleanTextLinkNumber('555.201.4410')).toBe('(555) 201-4410')
    expect(cleanTextLinkNumber('1 (555) 201 4410')).toBe('(555) 201-4410')
    expect(cleanTextLinkNumber('+44 20 7946 0958')).toBe('+44 20 7946 0958')
    expect(cleanTextLinkNumber('call me <b>')).toBe('')
    expect(cleanTextLinkNumber(42)).toBe('')
    expect(parseCardQrDesign({ textLinkNumber: '5552014410' }).textLinkNumber).toBe('(555) 201-4410')
    expect(parseCardQrDesign({}).fields).toMatchObject({ website: true, textLink: false, flyerTextLink: false, discount: false })
    // Never filled from the account phone.
    for (const file of ['app/api/workspace/card-qr/card/route.ts', 'app/api/workspace/card-qr/flyer/route.ts']) {
      expect(readFileSync(path.join(process.cwd(), file), 'utf8')).not.toMatch(/\.phone\b/)
    }
    expect(flyerTextLinkLine('')).toBe('')
    expect(flyerTextLinkLine('(555) 201-4410')).toBe('Text (555) 201-4410 for the shop link')
  })
})

describe('card copy', () => {
  it('uses the approved full name only to extend a first-name-only account', () => {
    expect(bizcardName('Kim', 'Kim Goforth')).toBe('Kim Goforth')
    expect(bizcardName('Kimberly Smith', 'Kim Goforth')).toBe('Kimberly Smith')
    expect(bizcardName('Louis Chapman')).toBe('Louis Chapman')
    expect(bizcardSocialHandle({ facebook: 'https://facebook.com/groups/123', instagram: 'https://instagram.com/dudesfizzfest/' })).toBe('@dudesfizzfest')
    expect(bizcardSocialHandle({ tiktok: '@fizz.queen' })).toBe('@fizz.queen')
    expect(bizcardSocialHandle({ tiktok: '@@fizz.queen' })).toBe('@fizz.queen')
    const both = { instagram: 'https://instagram.com/ig.me/', tiktok: 'https://www.tiktok.com/@tt.me' }
    expect(bizcardSocial(both, 'tiktok')).toEqual({ handle: '@tt.me', platform: 'tiktok' })
    expect(bizcardSocial(both, 'instagram')).toEqual({ handle: '@ig.me', platform: 'instagram' })
    // Chosen platform empty: fall back, and the mark follows the handle shown.
    expect(bizcardSocial({ instagram: '@ig.me' }, 'youtube')).toEqual({ handle: '@ig.me', platform: 'instagram' })
    expect(bizcardSocial({}, 'tiktok')).toEqual({ handle: '', platform: '' })
    const louis = {
      tiktok: 'https://www.tiktok.com/@sparklesuiteandfinder?is_from_webapp=1',
      facebook: 'https://www.facebook.com/profile.php',
    }
    expect(bizcardSocial(louis)).toEqual({ handle: '@sparklesuiteandfinder', platform: 'tiktok' })
    expect(bizcardSocial(louis, 'facebook')).toEqual({ handle: '@sparklesuiteandfinder', platform: 'tiktok' })
    // Handles that end in ".com" must survive intact (not read as a domain).
    expect(bizcardSocial({ tiktok: 'https://www.tiktok.com/@shopmy.gems.com?is_from_webapp=1' })).toEqual({
      handle: '@shopmy.gems.com',
      platform: 'tiktok',
    })
    expect(bizcardSocial({ facebook: 'https://www.facebook.com/profile.php?id=1' })).toEqual({ handle: '', platform: '' })
    expect(bizcardSocial({ youtube: '@fizz.tv' }, 'youtube')).toEqual({ handle: '@fizz.tv', platform: 'youtube' })
    expect(bizcardSocialHint(louis, 'facebook')).toBe(
      "Add your Facebook VIP link in Site settings to show it. Until then the card uses your TikTok handle, with that app's icon.",
    )
    expect(bizcardSocialHint(louis, 'tiktok')).toBe(
      'Your TikTok handle shows on the back with the TikTok icon.',
    )
    expect(bizcardSocialHint({ facebook: 'https://facebook.com/profile.php' }, 'facebook')).toBe(
      'Add your Facebook VIP link in Site settings to show it on the card.',
    )
    expect(bizcardWebsite('www.DudesFizzfest.com')).toBe('dudesfizzfest.com')
    expect(bizcardWebsite(null)).toBe('')
    expect(bizcardWebsite('')).toBe('')
  })
})

describe('card render', () => {
  it.each(KEYS)('%s front keeps the title in the safe area', async (key) => {
    for (const showTitle of ["Dude's Fizzfest", 'Sparkle & Shine with the Fizz Queens']) {
      const front = await renderBizcardFront({ key, showTitle, firstName: 'Louis' })
      const meta = await sharp(front.png).metadata()
      expect([meta.width, meta.height]).toEqual([BIZCARD_W, BIZCARD_H])
      for (const box of front.boxes) expect(inside(box), `${key} ${showTitle} ${JSON.stringify(box)}`).toBe(true)
    }
  }, 60_000)

  it.each(KEYS)('%s back scans with every detail on, with and without a center mark', async (key) => {
    for (const qrIcon of ['none', 'heart'] as const) {
      const back = await renderBizcardBack({ key, qrUrl: URL, qrIcon, fields: ALL, ...REP })
      expect(back.info.total).toBeLessThanOrEqual(back.info.avail)
      const t = back.layout.tile
      expect(await decodeFlyerQr(back.png, { x: t.x, y: t.y, width: t.size, height: t.size })).toBe(URL)
      // Shrunk to phone-photo size it still reads.
      const small = await sharp(back.png).resize(560).jpeg({ quality: 70 }).toBuffer()
      expect(await decodeFlyerQr(small)).toBe(URL)
    }
  }, 60_000)

  it('hides the website row without a custom domain even when the toggle is on', async () => {
    const none = await renderBizcardBack({ key: 'amethyst', qrUrl: URL, qrIcon: 'none', fields: ALL, ...REP, website: '' })
    const off = await renderBizcardBack({ key: 'amethyst', qrUrl: URL, qrIcon: 'none', fields: { ...ALL, website: false }, ...REP })
    expect(none.png.equals(off.png)).toBe(true)
  }, 30_000)

  it('draws the chosen platform mark instead of the generic @ icon', async () => {
    const base = { key: 'amethyst' as const, qrUrl: URL, qrIcon: 'none' as const, fields: ALL, ...REP }
    const at = await renderBizcardBack(base)
    const pngs = [at.png]
    for (const socialPlatform of ['tiktok', 'instagram', 'facebook', 'youtube']) {
      const r = await renderBizcardBack({ ...base, socialPlatform })
      expect(pngs.some((p) => p.equals(r.png))).toBe(false)
      pngs.push(r.png)
    }
    const unknown = await renderBizcardBack({ ...base, socialPlatform: 'myspace' })
    expect(unknown.png.equals(at.png)).toBe(true)
  }, 60_000)

  it.each(KEYS)('%s stacks every info field on its own line, including a short TikTok', async (key) => {
    const back = await renderBizcardBack({
      key,
      qrUrl: URL,
      qrIcon: 'none',
      fields: ALL,
      ...REP,
      social: '@louis',
      socialPlatform: 'tiktok',
    })
    const ids = back.layout.fields.map((field) => field.id)
    expect(ids).toEqual(['name', 'role', 'email', 'website', 'text', 'social', 'discount'])
    const left = back.layout.fields[0].x
    for (const field of back.layout.fields) {
      expect(field.x, field.id).toBe(left)
      expect(inside(field), `${key} ${field.id} ${JSON.stringify(field)}`).toBe(true)
    }
    for (let i = 1; i < back.layout.fields.length; i += 1) {
      expect(back.layout.fields[i].y).toBeGreaterThan(back.layout.fields[i - 1].y)
    }
    const text = back.layout.fields.find((field) => field.id === 'text')!
    const social = back.layout.fields.find((field) => field.id === 'social')!
    expect(social.y).toBeGreaterThanOrEqual(text.y2)
    expect(back.overflow).toBe(false)
    expect(back.warnings).toEqual([])
    const tile = back.layout.tile
    expect(tile.x).toBeGreaterThanOrEqual(BIZCARD_SAFE_BOX.x0)
    expect(tile.y).toBeGreaterThanOrEqual(BIZCARD_SAFE_BOX.y0)
    expect(tile.x + tile.size).toBeLessThanOrEqual(BIZCARD_SAFE_BOX.x1)
    expect(tile.y + tile.size + 18 + 84).toBeLessThanOrEqual(BIZCARD_SAFE_BOX.y1 + 1)
  }, 30_000)

  it('omits empty fields and still stacks the ones that remain', async () => {
    const back = await renderBizcardBack({
      key: 'custom-brittany',
      qrUrl: URL,
      qrIcon: 'none',
      fields: { name: true, email: false, website: true, textLink: true, social: true, discount: false },
      ...REP,
      email: '',
      website: '',
      social: '@fizz',
      socialPlatform: 'tiktok',
    })
    expect(back.layout.fields.map((field) => field.id)).toEqual(['name', 'role', 'text', 'social'])
    const [text, social] = back.layout.fields.filter((field) => field.id === 'text' || field.id === 'social')
    expect(social.x).toBe(text.x)
    expect(social.y).toBeGreaterThanOrEqual(text.y2)
    for (const field of back.layout.fields) expect(inside(field)).toBe(true)
    expect(back.warnings).toEqual([])
  }, 30_000)

  it('wraps a long TikTok handle onto a second line of its own row', async () => {
    const social = `@${'a'.repeat(29)}`
    const back = await renderBizcardBack({
      key: 'amethyst',
      qrUrl: URL,
      qrIcon: 'none',
      fields: { name: true, email: true, website: false, textLink: true, social: true, discount: false },
      ...REP,
      website: '',
      social,
      socialPlatform: 'tiktok',
    })
    const text = back.layout.fields.find((field) => field.id === 'text')!
    const handle = back.layout.fields.find((field) => field.id === 'social')!
    expect(handle.x).toBe(text.x)
    expect(handle.y).toBeGreaterThanOrEqual(text.y2)
    expect(handle.y2 - handle.y).toBeGreaterThan(40)
    expect(inside(handle)).toBe(true)
    expect(back.overflow).toBe(false)
    expect(back.warnings).toEqual([])
  }, 30_000)

  it('keeps a full long profile, including a wrapped TikTok, inside the safe area', async () => {
    const back = await renderBizcardBack({
      key: 'emerald-garden',
      qrUrl: URL,
      qrIcon: 'heart',
      fields: ALL,
      name: 'Alexandria Montgomery-Whitfield',
      email: 'alexandria.montgomerywhitfield@gmail.com',
      website: 'sparkleandshinefizzqueens.com',
      textLinkNumber: '(555) 201-4410',
      social: `@${'a'.repeat(29)}`,
      socialPlatform: 'tiktok',
    })
    expect(back.overflow).toBe(false)
    expect(back.warnings).toEqual([])
    const text = back.layout.fields.find((field) => field.id === 'text')!
    const social = back.layout.fields.find((field) => field.id === 'social')!
    expect(social.x).toBe(text.x)
    expect(social.y).toBeGreaterThanOrEqual(text.y2)
    for (const field of back.layout.fields) expect(inside(field), field.id).toBe(true)
  }, 30_000)

  it('drops the text line when no number was entered', async () => {
    const withNumber = await renderBizcardBack({ key: 'amethyst', qrUrl: URL, qrIcon: 'none', fields: ALL, ...REP })
    const without = await renderBizcardBack({ key: 'amethyst', qrUrl: URL, qrIcon: 'none', fields: ALL, ...REP, textLinkNumber: '' })
    expect(withNumber.png.equals(without.png)).toBe(false)
    const off = await renderBizcardBack({ key: 'amethyst', qrUrl: URL, qrIcon: 'none', fields: { ...ALL, textLink: false }, ...REP })
    expect(off.png.equals(without.png)).toBe(true)
  }, 30_000)

  it('builds a two-page CMYK print PDF with trim and bleed boxes', async () => {
    const front = await renderBizcardFront({ key: 'gilded-autumn', showTitle: "Dude's Fizzfest", firstName: 'Louis' })
    const back = await renderBizcardBack({ key: 'gilded-autumn', qrUrl: URL, qrIcon: 'none', fields: ALL, ...REP })
    const pdf = await buildBizcardPrintPdf({ front: front.png, back: back.png })
    expect(text0(pdf)).not.toMatch(/\/Font|BT /)
    const text = pdf.toString('latin1')
    expect(text.startsWith('%PDF-1.4')).toBe(true)
    expect(text).toContain('/Count 2')
    expect(text.match(/\/DeviceCMYK/g)).toHaveLength(2)
    expect(text).toContain('/TrimBox [27.000 27.000 279.000 171.000]')
    expect(text).toContain('/BleedBox [18.000 18.000 288.000 180.000]')
    expect(text).toContain('/MediaBox [0 0 306.000 198.000]')
  }, 30_000)
})

describe('flyer text-to-link line', () => {
  it('adds the line under the website and the flyer still scans', async () => {
    const { renderCardQrFlyerParts } = await import('@/lib/workspace/card-qr/render')
    const { renderCheckedFlyerFiles } = await import('@/lib/workspace/card-qr/flyer-encode')
    const { resolveCardQrPalette } = await import('@/lib/workspace/card-qr/palette')
    const base = {
      palette: resolveCardQrPalette({ templateId: 'match-site', appearancePreset: 'amethyst' }),
      destinationUrl: URL,
      showQr: true,
      appearancePreset: 'amethyst' as const,
      showTitle: "Dude's Fizzfest",
      tagline: '',
      firstName: 'Louis',
      website: 'DUDESFIZZFEST.COM',
    }
    const plain = await renderCardQrFlyerParts(base)
    expect(plain.layout.textLink).toBeNull()
    const parts = await renderCardQrFlyerParts({ ...base, textLink: flyerTextLinkLine('(555) 201-4410') })
    expect(parts.layout.textLink?.lines.join(' ')).toBe('Text (555) 201-4410 for the shop link')
    expect(parts.layout.textLink!.top).toBeGreaterThan(parts.layout.website!.top)
    await expect(renderCheckedFlyerFiles(parts.flyer, URL, parts.layout.qr)).resolves.toBeTruthy()
  }, 60_000)
})

describe('preflight (Minuteman specs)', () => {
  const LONG = {
    name: 'Alexandria Montgomery-Whitfield',
    email: 'alexandria.montgomerywhitfield@gmail.com',
    website: 'sparkleandshinefizzqueens.com',
    textLinkNumber: '(555) 201-4410',
    social: '@sparkleandshinefizzqueens',
  }
  it.each(['amethyst', 'emerald-garden', 'custom-kim'] as const)('%s keeps long details at 8 pt or wraps/drops them with a warning', async (key) => {
    const back = await renderBizcardBack({ key, qrUrl: URL, qrIcon: 'heart', fields: ALL, ...LONG })
    expect(back.overflow).toBe(false)
    expect(back.info.total).toBeLessThanOrEqual(back.info.avail)
    const t = back.layout.tile
    expect(await decodeFlyerQr(back.png, { x: t.x, y: t.y, width: t.size, height: t.size })).toBe(URL)
  }, 30_000)

  it('maps near-black to rich black and caps other ink at 300%', async () => {
    const { toPressCmyk } = await import('@/lib/workspace/card-qr/bizcard-render')
    const png = await sharp({ create: { width: 3, height: 1, channels: 3, background: '#080808' } })
      .composite([{ input: { create: { width: 1, height: 1, channels: 3, background: '#2a1218' } }, left: 1, top: 0 },
        { input: { create: { width: 1, height: 1, channels: 3, background: '#ffffff' } }, left: 2, top: 0 }])
      .png().toBuffer()
    const c = await toPressCmyk(png)
    expect([...c.data.subarray(0, 4)]).toEqual([255, 255, 255, 255])
    const mid = [...c.data.subarray(4, 8)]
    expect(mid.reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(765)
    expect(mid.reduce((a, b) => a + b, 0)).toBeGreaterThan(400)
    expect([...c.data.subarray(8, 12)].reduce((a, b) => a + b, 0)).toBeLessThan(10)
  })
})


describe('print choices', () => {
  it('prints selected accounts in order and uses the Facebook VIP name', () => {
    const design = parseCardQrDesign({
      socialPlatforms: ['youtube', 'facebook', 'whatnot', 'tiktok'],
      facebookVipLabel: 'VIP Shop',
    })
    expect(printSocialAccounts({
      youtube: 'https://youtube.com/@fixtureshop',
      facebook: 'https://www.facebook.com/groups/12345',
      whatnot: 'https://whatnot.com/user/fixtureshop',
    }, design)).toEqual([
      { platform: 'youtube', handle: '@fixtureshop' },
      { platform: 'facebook', handle: 'VIP Shop' },
      { platform: 'whatnot', handle: '@fixtureshop' },
    ])
  })

  it.each(KEYS)('fits a holiday message in the print safe area on %s', async key => {
    const result = await renderBizcardFront({ key, showTitle: 'Example Jewelry Studio', firstName: 'Jamie', message: 'Merry Christmas' })
    expect(result.boxes.length).toBeGreaterThanOrEqual(3)
    expect(result.boxes.every(inside)).toBe(true)
  })

  it('fits the VIP headline and rule above the show title on every card theme', async () => {
    for (const key of KEYS) {
      const { png, boxes: [headline, ...details] } = await renderBizcardFront({
        key, showTitle: 'Example Jewelry Studio', firstName: 'Jamie', message: 'VIP',
      })
      expect(headline.x, key).toBeGreaterThanOrEqual(BIZCARD_SAFE_BOX.x0)
      expect(headline.x2, key).toBeLessThanOrEqual(BIZCARD_SAFE_BOX.x1)
      expect(headline.y, key).toBeGreaterThanOrEqual(BIZCARD_SAFE_BOX.y0)
      expect(headline.y2, key).toBeLessThanOrEqual(BIZCARD_SAFE_BOX.y1)
      expect(headline.y2 - headline.y, key).toBeGreaterThan(48)
      expect(details.length, key).toBeGreaterThanOrEqual(2)
      expect(details.every(box => inside(box) && box.y > headline.y2), key).toBe(true)

      const formerBadge = await sharp(png)
        .extract({ left: BIZCARD_SAFE_BOX.x1 - 28, top: BIZCARD_SAFE_BOX.y0 + 39, width: 8, height: 8 })
        .raw().toBuffer()
      const darkBadge = Buffer.alloc(formerBadge.length, Buffer.from([0x34, 0x25, 0x2f]))
      expect(formerBadge.equals(darkBadge), key).toBe(false)
    }
  }, 15_000)
})
