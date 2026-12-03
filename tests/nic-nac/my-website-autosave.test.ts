import { describe, expect, it } from 'vitest'
import { AMETHYST_SKIN_CARDS } from '@/lib/amethyst/skin-cards'
import { groupThemeCards } from '@/lib/amethyst/theme-groups'
import {
  AUTOSAVE_WAIT_MS,
  autosaveTiming,
  changedSiteSettingsPayload,
  collectSiteSettingsFieldErrors,
  completeSiteSettingsSaveSnapshot,
  discountCodeFieldError,
  draftHoldingInvalidFields,
  mergePreparedSiteSettingsDraft,
  SITE_FIELD_IDS,
  videoLinkFieldError,
} from '@/app/nic-nac/components/site-settings-save'
import type { SiteSettingsDraft } from '@/app/nic-nac/components/DashboardPlaceholder'

const savedWithoutDiscount = {
  shopLink: 'https://shop.example/sasha',
  email: 'hello@sparklebysasha.example',
  socialHandles: { instagram: 'https://example.com/instagram/sasha' },
} as SiteSettingsDraft

const saved = {
  ...savedWithoutDiscount,
  signupDiscountCode: 'SASHA10',
  signupDiscountEnabled: true,
  signupDiscountMessage: 'Ten dollars off',
}

describe('My Website autosave', () => {
  it('waits 1.5s after text and saves a theme immediately', () => {
    expect(AUTOSAVE_WAIT_MS).toBe(1500)
    expect(autosaveTiming({ tagline: 'Live jewelry' })).toBe('debounce')
    expect(autosaveTiming({ appearancePreset: 'silver_bells' })).toBe('now')
    expect(autosaveTiming({ tickerVisible: false })).toBe('now')
  })

  it('leaves an invalid store link out of the save and keeps the other edits', () => {
    const ready = draftHoldingInvalidFields({
      ...saved,
      shopLink: 'not a url',
      tagline: 'A new tagline',
    }, saved)
    expect(ready.shopLink).toBe(saved.shopLink)
    expect(ready.tagline).toBe('A new tagline')
  })

  it('saves Off while holding an invalid replacement code', () => {
    const previous = { ...saved, signupDiscountCode: 'WELCOME10' }
    const draft = { ...previous, signupDiscountCode: 'WELCOME 10', signupDiscountEnabled: false }
    const next = draftHoldingInvalidFields(draft, previous)

    expect(next.signupDiscountCode).toBe('WELCOME10')
    expect(changedSiteSettingsPayload(previous, next)).toHaveProperty('signupDiscountEnabled', false)
    expect(changedSiteSettingsPayload(previous, next)).not.toHaveProperty('signupDiscountCode')
    expect(collectSiteSettingsFieldErrors(draft)[0]?.id).toBe(SITE_FIELD_IDS.discountCode)

    const response = completeSiteSettingsSaveSnapshot(previous, { ...savedWithoutDiscount, signupDiscountEnabled: false })
    expect(response).toMatchObject({ signupDiscountCode: 'WELCOME10', signupDiscountEnabled: false })
    expect(mergePreparedSiteSettingsDraft(draft, previous, response)).toMatchObject({
      signupDiscountCode: 'WELCOME 10', signupDiscountEnabled: false,
    })
  })

  it.each(['', 'WELCOME_10', 'WELCOME 10'])('holds activation for code %j', (code) => {
    const previous = { ...saved, signupDiscountCode: '', signupDiscountEnabled: false }
    const draft = { ...previous, signupDiscountCode: code, signupDiscountEnabled: true }
    const next = draftHoldingInvalidFields(draft, previous)

    expect(next.signupDiscountEnabled).toBe(false)
    expect(changedSiteSettingsPayload(previous, next)).not.toHaveProperty('signupDiscountEnabled')
    expect(changedSiteSettingsPayload(previous, next)).not.toHaveProperty('signupDiscountCode')
    expect(collectSiteSettingsFieldErrors(draft)[0]).toMatchObject({
      id: SITE_FIELD_IDS.discountCode,
      message: 'Use 1 to 40 letters, numbers, or hyphens. No spaces or underscores.',
    })
  })

  it('accepts hyphens and keeps the saved code in use until a valid edit replaces it', () => {
    expect(discountCodeFieldError('Welcome-10', true)).toBeNull()
    const draft = { ...saved, signupDiscountCode: 'SASHA_10' }
    const next = draftHoldingInvalidFields(draft, saved)

    expect(next.signupDiscountCode).toBe(saved.signupDiscountCode)
    expect(next.signupDiscountEnabled).toBe(true)
  })

  it('keeps On and the saved WELCOME10 when autosave returns an incomplete snapshot', () => {
    const previous = { ...saved, signupDiscountCode: 'WELCOME10', signupDiscountOffer: '10% off' }
    const draft = { ...previous, signupDiscountCode: 'WELCOME 10', bannerText: 'Updated banner' }
    const patch = changedSiteSettingsPayload(previous, draftHoldingInvalidFields(draft, previous))

    expect(patch).not.toHaveProperty('signupDiscountCode')
    expect(patch).not.toHaveProperty('signupDiscountEnabled')
    const response = completeSiteSettingsSaveSnapshot(previous, { ...savedWithoutDiscount, bannerText: draft.bannerText })
    expect(response).toMatchObject({ signupDiscountCode: 'WELCOME10', signupDiscountEnabled: true, signupDiscountOffer: '10% off' })
    const merged = mergePreparedSiteSettingsDraft(draft, previous, response)
    expect(merged).toMatchObject({ signupDiscountCode: 'WELCOME 10', signupDiscountEnabled: true })
    expect(collectSiteSettingsFieldErrors(merged)[0]).toMatchObject({
      id: SITE_FIELD_IDS.discountCode,
      message: 'Use 1 to 40 letters, numbers, or hyphens. No spaces or underscores.',
    })
    expect(mergePreparedSiteSettingsDraft(draft, previous, { ...response, signupDiscountEnabled: false }))
      .toMatchObject({ signupDiscountCode: 'WELCOME 10', signupDiscountEnabled: true })
  })

  it('keeps the video links the server can save', () => {
    expect(videoLinkFieldError('https://vm.tiktok.com/ZMabcdef/')).toBeNull()
    expect(videoLinkFieldError('https://www.tiktok.com/t/ZMabcdef/')).toBeNull()
    expect(videoLinkFieldError('<blockquote cite="https://www.tiktok.com/@sparkle/video/1234567890123456789"></blockquote>')).toBeNull()
    expect(videoLinkFieldError('https://youtu.be/aBcDeF12')).toBeNull()
    expect(videoLinkFieldError('https://fb.watch/abc123/')).toBeNull()
    expect(videoLinkFieldError('this is not a video link')).toEqual(expect.any(String))
  })
})

describe('theme families', () => {
  it('puts Silver Bells in Christmas and Gobble and Fizz in Thanksgiving', () => {
    const offered = AMETHYST_SKIN_CARDS.filter((card) => card.selectable !== false && card.visibility === 'community')
    const groups = groupThemeCards(offered, [], 'amethyst', new Date('2026-11-24T18:00:00Z'))
    const christmas = groups.holiday.find((group) => group.series === 'christmas')
    const thanksgiving = groups.holiday.find((group) => group.series === 'thanksgiving')
    const fall = groups.holiday.find((group) => group.series === 'fall')
    expect(christmas?.themes.map((theme) => theme.id)).toEqual(expect.arrayContaining(['silver_bells', 'starlight_christmas_hollow']))
    expect(thanksgiving?.themes.map((theme) => theme.id)).toContain('gobble_and_fizz')
    expect(fall?.themes.map((theme) => theme.id)).toEqual(expect.arrayContaining(['pie_please', 'gilded_autumn', 'fall_owl_harvest_moon']))
    expect(groups.roseGold.map((theme) => theme.id)).toEqual(expect.arrayContaining(['rose_gold', 'sparkle_suite_morganite']))
    expect(groups.bombParty.map((theme) => theme.id)).toContain('amethyst')
    expect(groups.general.map((theme) => theme.id)).toContain('sunset_beach')
    expect(offered.some((card) => card.id === 'rose_quartz')).toBe(false)
    expect(christmas?.inSeason).toBe(true)
    expect(groups.holiday.findIndex((group) => group.series === 'halloween')).toBeGreaterThan(
      groups.holiday.findIndex((group) => group.series === 'christmas'),
    )
  })
})
