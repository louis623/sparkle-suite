// @vitest-environment jsdom
import { createElement, useState } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { act } from 'react'
import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SiteSettingsCard, type SiteSettingsDraft } from '@/app/nic-nac/components/DashboardPlaceholder'
import {
  buildSiteSetupChecklist,
  siteSectionStatus,
  siteSetupRemaining,
} from '@/app/nic-nac/components/site-settings-layout'
import { isMyWebsiteLayoutHarnessEnabled } from '@/app/dev/my-website-layout-harness/access'
import { getAmethystSkinCard } from '@/lib/amethyst/skin-cards'
import { buildCustomerSitePreviewHrefs } from '@/lib/nic-nac/rep-links'
import { presentSignupDiscount } from '@/lib/public-site/signup-discount'
import type { SiteSettingsDashboardResult } from '@/lib/services/types'

const sections = [
  'top-bar',
  'hero',
  'about',
  'bomb-party',
  'signup',
  'footer',
] as const

const controls: Array<{ id: string; section: string; optional?: boolean }> = [
  { id: 'business-name', section: 'top-bar' },
  { id: 'display-name', section: 'top-bar' },
  { id: 'shop-link', section: 'top-bar' },
  { id: 'ticker-text', section: 'top-bar' },
  { id: 'ticker-emoji', section: 'top-bar' },
  { id: 'ticker-link-url', section: 'top-bar' },
  { id: 'link-selected-words', section: 'top-bar' },
  { id: 'plain-text-links', section: 'top-bar' },
  { id: 'show-announcements', section: 'top-bar' },
  { id: 'hero-headline', section: 'hero' },
  { id: 'hero-subtitle', section: 'hero' },
  { id: 'reveal-video', section: 'bomb-party' },
  { id: 'reveal-caption', section: 'bomb-party' },
  { id: 'about-title', section: 'about' },
  { id: 'about-story', section: 'about' },
  { id: 'about-photo', section: 'about' },
  { id: 'smart-frame', section: 'about' },
  { id: 'photo-caption', section: 'about' },
  { id: 'remove-photo', section: 'about' },
  { id: 'about-video', section: 'about' },
  { id: 'video-caption', section: 'about' },
  { id: 'remove-video', section: 'about' },
  { id: 'britt-about-section', section: 'about' },
  { id: 'signup-switch', section: 'signup' },
  { id: 'discount-code', section: 'signup' },
  { id: 'discount-offer', section: 'signup' },
  { id: 'discount-message', section: 'signup' },
  { id: 'tagline', section: 'footer' },
  { id: 'email', section: 'footer' },
  { id: 'social-link', section: 'footer' },
  { id: 'social-show-on-site', section: 'footer' },
  { id: 'social-show-in-hero', section: 'footer' },
  { id: 'member-team', section: 'footer' },
]

const video = 'https://www.youtube.com/shorts/abcdefghijk'

const ready = {
  displayName: 'Sasha',
  businessName: 'Sparkle by Sasha',
  email: 'hello@sparklebysasha.com',
  phone: '',
  shopLink: 'https://bombparty.com/sasha',
  bannerText: '',
  bannerVisible: false,
  tickerText: '[Live tonight](https://bombparty.com/live)\nShop the [new drop](https://bombparty.com/sasha)',
  tickerVisible: true,
  tagline: 'Live sparkle, zero stress.',
  heroHeadline: 'Real jewelry. Live reveals.',
  heroSubtitle: 'Come watch a reveal with Sasha.',
  heroImageUrl: '',
  heroAnimationType: 'soft_glow' as const,
  teamName: 'Moonstone Squad',
  memberTeamName: 'Upline Gems',
  showJoinPage: true,
  joinTeamAccessEnabled: true,
  danceFloorVisible: true,
  liveLineupVisible: true,
  customerSiteTemplate: 'amethyst' as const,
  appearancePreset: 'amethyst' as const,
  signupDiscountEnabled: true,
  signupDiscountCode: 'SASHA10',
  signupDiscountMessage: 'Ten dollars off your first box.',
  aboutHeading: 'Meet Sasha',
  aboutNarrative: 'Sasha started hosting live jewelry reveals for her neighborhood.',
  socialHandles: {
    instagram: 'https://instagram.com/sparklebysasha',
    facebook: 'https://facebook.com/sparklebysasha',
    tiktok: 'https://www.tiktok.com/@sparklebysasha',
    youtube: 'https://www.youtube.com/@sparklebysasha',
    whatnot: 'https://www.whatnot.com/user/sparklebysasha',
  },
  socialVisibility: {
    instagram: true,
    facebook: true,
    tiktok: true,
    youtube: true,
    whatnot: true,
    instagramHero: true,
    facebookVipHero: true,
  },
  homepageMediaSlots: [
    { key: 'showcase' as const, caption: 'A live reveal', imageUrl: '', videoUrl: video, isVisible: true },
    {
      key: 'about_1' as const,
      caption: 'Sasha at a show',
      imageUrl: 'https://example.com/sasha.jpg',
      videoUrl: '',
      isVisible: true,
      sectionVisible: true,
    },
    { key: 'about_2' as const, caption: 'First short video', imageUrl: '', videoUrl: video, isVisible: true },
    { key: 'about_3' as const, caption: 'Second short video', imageUrl: '', videoUrl: video, isVisible: true },
    { key: 'about_4' as const, caption: 'Third short video', imageUrl: '', videoUrl: video, isVisible: true },
  ],
}

function gapsDraft(): SiteSettingsDraft {
  return {
    ...ready,
    shopLink: 'bombparty.com/x',
    homepageMediaSlots: ready.homepageMediaSlots.map((slot) =>
      slot.key === 'about_1' ? { ...slot, imageUrl: '' } : slot,
    ),
  }
}

let host: HTMLDivElement
let root: Root

beforeEach(() => {
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => undefined,
    removeListener: () => undefined,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    dispatchEvent: () => false,
  })) as typeof window.matchMedia
})

afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

async function renderCard(draft: SiteSettingsDraft, extra: {
  britt?: boolean
  savedPreset?: SiteSettingsDraft['appearancePreset']
  lookPreview?: SiteSettingsDashboardResult['lookPreview']
  repId?: string
  publicSiteSlug?: string
  publicSiteUrl?: string
  joinTeamAccessEnabled?: boolean
  actionState?: Parameters<typeof SiteSettingsCard>[0]['actionState']
} = {}) {
  await act(async () => {
    root.render(
      createElement(SiteSettingsCard, {
        state: {
          status: 'ready',
          settings: {
            ...draft,
            appearancePreset: extra.savedPreset ?? draft.appearancePreset,
            joinTeamAccessEnabled: extra.joinTeamAccessEnabled ?? true,
            lookPreview: extra.lookPreview,
          },
        },
        draft,
        repId: extra.repId,
        publicSiteSlug: extra.publicSiteSlug,
        actionState: extra.actionState,
        publicSiteUrl: extra.publicSiteUrl ?? 'https://sparklebysasha.example',
        isBrittWithBling: extra.britt === true,
      }),
    )
  })
}

describe('Saved My Website Preview', () => {
  const site = { publicSiteSlug: 'sparklebysasha' }
  const homepage = '/sparklebysasha'
  const editorIds = ['site-look-title', 'site-about-title', 'site-signup-title', 'site-links-title']
  const previewSelector = '[aria-label^="Preview "][aria-label$="saved site, opens in a new tab"]'
  const preview = (scope: ParentNode) =>
    scope.querySelector('[aria-label="Preview your homepage, saved site, opens in a new tab"]')
  const shareSelector = 'button[popovertarget="share-my-site"]'
  const pagePreviews = () => [...host.querySelectorAll(previewSelector)].filter((control) => !control.closest('dialog'))

  function expectPreviewLink(control: Element | null, href: string) {
    expect(control).toBeInstanceOf(HTMLAnchorElement)
    expect(control?.getAttribute('aria-label')).toBe('Preview your homepage, saved site, opens in a new tab')
    expect(control?.getAttribute('href')).toBe(href)
    expect(control?.getAttribute('target')).toBe('_blank')
    expect(control?.getAttribute('rel')).toBe('noopener noreferrer')
    expect(control?.textContent?.trim()).toBe('Preview')
    expect(control?.querySelector('svg[aria-hidden="true"]')).not.toBeNull()
  }

  function expectDisabledPreview(control: Element | null, note: string) {
    expect(control).toBeInstanceOf(HTMLButtonElement)
    expect((control as HTMLButtonElement).disabled).toBe(true)
    expect(control?.hasAttribute('href')).toBe(false)
    const noteId = control?.getAttribute('aria-describedby')
    expect(document.getElementById(noteId ?? '')?.textContent).toContain(note)
  }

  it('builds all three same-origin routes with a slug and with the rep ID fallback', () => {
    expect(buildCustomerSitePreviewHrefs({ publicSiteSlug: ' SparkleBySasha ', repId: 'rep-1' })).toEqual({
      homepage,
      danceFloor: `${homepage}/trade`,
      joinTeam: `${homepage}/join`,
    })
    expect(buildCustomerSitePreviewHrefs({ publicSiteSlug: ' ', repId: ' rep+1 ' })).toEqual({
      homepage: '/amethyst/Homepage.html?c=rep%2B1',
      danceFloor: '/amethyst/Trade.html?c=rep%2B1',
      joinTeam: '/amethyst/Join.html?c=rep%2B1',
    })
    expect(buildCustomerSitePreviewHrefs({ publicSiteSlug: ' ', repId: '' })).toBeNull()
  })

  it('puts one page-level saved-homepage Preview next to Share my site', async () => {
    await renderCard(ready, site)
    const previews = pagePreviews()
    expect(previews).toHaveLength(1)
    const share = host.querySelector(shareSelector)
    expect(share?.textContent).toBe('Share my site')
    expect(share?.parentElement?.nextElementSibling?.contains(previews[0])).toBe(true)
    expectPreviewLink(previews[0], homepage)
    expect(host.querySelectorAll(previewSelector)).toHaveLength(5)
  })

  it('keeps the page-level Preview when the rep ID fallback hides Share my site', async () => {
    const fallback = '/amethyst/Homepage.html?c=rep-1'
    await renderCard(ready, { repId: 'rep-1', publicSiteUrl: fallback })
    expect(host.querySelector(shareSelector)).toBeNull()
    const previews = pagePreviews()
    expect(previews).toHaveLength(1)
    expectPreviewLink(previews[0], fallback)
  })

  it('gives each of the four tiles only its editor button and no Preview', async () => {
    await renderCard(ready, site)
    const tiles = host.querySelectorAll('[data-testid="my-website-home"] article:has(> button [data-tile-art])')
    expect(tiles).toHaveLength(4)
    const showEditors = editorIds.map((titleId) => {
      const dialog = host.querySelector(`[aria-labelledby="${titleId}"]`)!
      const showModal = vi.fn()
      Object.defineProperty(dialog, 'showModal', { value: showModal })
      return showModal
    })

    tiles.forEach((tile, index) => {
      const editor = tile.querySelector<HTMLButtonElement>(':scope > button')!
      expect(tile.querySelector(previewSelector)).toBeNull()
      expect(tile.querySelectorAll('button, a')).toHaveLength(1)
      act(() => editor.click())
      showEditors.forEach((showModal, editorIndex) => {
        expect(showModal).toHaveBeenCalledTimes(editorIndex === index ? 1 : 0)
        showModal.mockClear()
      })
    })
  })

  it('shows all three page switches without Previews and keeps the locked Join Team hint', async () => {
    await renderCard(ready, { joinTeamAccessEnabled: false })
    const strip = host.querySelector('[data-page-strip]')!
    expect([...strip.querySelectorAll('[role="switch"]')].map((control) => control.getAttribute('data-site-control')))
      .toEqual(['dance-floor', 'join-team', 'live-lineup'])
    expect(strip.querySelector(previewSelector)).toBeNull()
    expect(strip.textContent).not.toContain('Site address not set')
    expect(strip.textContent).not.toContain('before previewing')
    const join = strip.querySelector<HTMLInputElement>('[data-site-control="join-team"]')!
    expect(join.disabled).toBe(true)
    expect(document.getElementById(join.getAttribute('aria-describedby') ?? '')?.textContent)
      .toBe('Available to selected early-access team leaders.')
    expect(strip.querySelector('[data-site-control="team-settings"]')?.textContent).toBe('Team settings')
  })

  it.each([
    ['dance-floor', 'Dance Floor', 'danceFloorVisible'],
    ['join-team', 'Join Team', 'showJoinPage'],
    ['live-lineup', 'Live Lineup', 'liveLineupVisible'],
  ] as const)('changes %s visibility only from its switch', async (control, name, setting) => {
    const onDraftChange = vi.fn()

    function Harness() {
      const [draft, setDraft] = useState<SiteSettingsDraft>(ready)
      return createElement(SiteSettingsCard, {
        state: { status: 'ready', settings: ready },
        draft,
        ...site,
        onDraftChange: (patch) => {
          onDraftChange(patch)
          setDraft((current) => ({ ...current, ...patch }))
        },
      })
    }

    await act(async () => {
      root.render(createElement(Harness))
    })
    const toggle = host.querySelector<HTMLInputElement>(`[data-page-strip] [role="switch"][data-site-control="${control}"]`)!
    const title = document.getElementById(toggle.getAttribute('aria-labelledby') ?? '')!
    const statusRow = toggle.closest('label')!.parentElement!
    const status = statusRow.querySelector<HTMLElement>(':scope > span')!
    expect(title.textContent).toBe(name)
    expect(toggle.checked).toBe(true)

    for (const element of [title, status, statusRow.parentElement!]) {
      act(() => element.click())
      expect(toggle.checked).toBe(true)
    }
    expect(onDraftChange).not.toHaveBeenCalled()

    act(() => toggle.click())
    expect(onDraftChange).toHaveBeenCalledExactlyOnceWith({ [setting]: false })
    expect(toggle.checked).toBe(false)
    expect(status.textContent).toBe('Hidden')
  })

  it('disables all five Previews when the site address is missing, even with a share URL', async () => {
    await renderCard(ready)
    expect(host.querySelector(shareSelector)).not.toBeNull()
    const previews = host.querySelectorAll(previewSelector)
    expect(previews).toHaveLength(5)
    for (const control of previews) expectDisabledPreview(control, 'Site address not set')
  })

  it('keeps the saved-homepage links available during saves and errors, with editor Previews before Close', async () => {
    for (const actionState of [
      { pending: true, error: null, helperMessage: null },
      { pending: false, error: 'Unable to save', helperMessage: null },
    ]) {
      await renderCard(ready, { ...site, actionState })
      expectPreviewLink(pagePreviews()[0], homepage)
      for (const titleId of editorIds) {
        const dialog = host.querySelector(`[aria-labelledby="${titleId}"]`)!
        const link = preview(dialog)
        expectPreviewLink(link, homepage)
        expect(link?.nextElementSibling?.getAttribute('aria-label')).toBe('Close')
        expect(link?.parentElement?.parentElement?.contains(dialog.querySelector(`#${titleId}`))).toBe(true)
        expect(dialog.querySelectorAll(previewSelector)).toHaveLength(1)
      }
      expect(host.querySelector('[aria-labelledby="site-theme-title"]')?.querySelector(previewSelector)).toBeNull()
    }
  })
})

describe('Look tile preview', () => {
  const draft = { ...ready, appearancePreset: 'silver_bells' } as const
  const poster = getAmethystSkinCard(draft.appearancePreset).thumb
  const stored = { status: 'ready', desktopUrl: '/old-desktop.webp', phoneUrl: '/old-phone.webp' } as const
  const captured = { status: 'ready', desktopUrl: '/new-desktop.webp', phoneUrl: '/new-phone.webp' } as const
  const tile = () => host.querySelector('[data-tile-art="look"]')!

  it('shows the current poster before saving and through a failed recapture', async () => {
    await renderCard(ready, { lookPreview: stored })
    const oldShot = tile().querySelector<HTMLImageElement>('picture img')!
    Object.defineProperty(oldShot, 'naturalWidth', { value: 1440 })
    await act(async () => { oldShot.dispatchEvent(new Event('load')) })
    expect(tile().getAttribute('data-look-source')).toBe('shot')

    await renderCard(draft, { savedPreset: ready.appearancePreset, lookPreview: stored })
    expect(tile().querySelector('img')?.getAttribute('src')).toBe(poster)
    expect(tile().querySelector('picture')).toBeNull()

    for (const status of ['updating', 'failed'] as const) {
      await renderCard(draft, { lookPreview: { ...stored, status } })
      expect(tile().querySelector('img')?.getAttribute('src')).toBe(poster)
      expect(tile().querySelector('picture')).toBeNull()
    }
  })

  it('shows the current theme label when there is no poster', async () => {
    const theme = getAmethystSkinCard('rose_gold')
    expect(theme.thumb).toBeNull()
    await renderCard({ ...ready, appearancePreset: 'rose_gold' }, { lookPreview: { ...stored, status: 'failed' } })
    expect(tile().textContent).toBe(theme.label)
    expect(tile().querySelector('img')).toBeNull()
  })

  it('swaps to decoded ready URLs even if the give-up callback changes mid-load', async () => {
    await renderCard(draft, { lookPreview: { ...stored, status: 'updating' } })
    await renderCard(draft, { lookPreview: captured })
    const picture = tile().querySelector('picture')!
    const image = picture.querySelector('img')!
    const decoded = Promise.withResolvers<void>()
    Object.defineProperties(image, {
      naturalWidth: { value: 1440 },
      decode: { value: () => decoded.promise },
    })
    await act(async () => { image.dispatchEvent(new Event('load')) })
    expect(picture.hidden).toBe(true)
    expect(tile().querySelector('img')?.getAttribute('src')).toBe(poster)

    await renderCard(draft, { lookPreview: captured })
    await act(async () => { decoded.resolve() })
    expect(picture.hidden).toBe(false)
    expect(tile().getAttribute('data-look-source')).toBe('shot')
    expect(tile().querySelector('img')?.getAttribute('src')).toBe(captured.desktopUrl)
    expect(picture.querySelector('source')?.getAttribute('srcset')).toBe(captured.phoneUrl)
  })

  it('keeps the poster visible when a ready screenshot fails to load', async () => {
    await renderCard(draft, { lookPreview: captured })
    expect(tile().textContent).toContain('Updating preview')
    await act(async () => { tile().querySelector('picture img')!.dispatchEvent(new Event('error')) })
    expect(tile().textContent).not.toContain('Updating preview')
    expect(tile().querySelector('picture')?.hidden).toBe(true)
    expect(tile().querySelector('img')?.getAttribute('src')).toBe(poster)
  })
})

describe('site settings layout map', () => {
  it('keeps every current control in one homepage section, in customer scroll order', async () => {
    await renderCard({ ...ready, signupDiscountOffer: 'Ten dollars off' }, { britt: true })
    expect(
      [...host.querySelectorAll('[data-site-section]')].map((node) => node.getAttribute('data-site-section')),
    ).toEqual([...sections])

    for (const control of controls) {
      const nodes = [...host.querySelectorAll(`[data-site-control="${control.id}"]`)]
      expect(nodes.length, control.id).toBeGreaterThan(0)
      const found = new Set(
        nodes.map((node) => node.closest('[data-site-section]')?.getAttribute('data-site-section')),
      )
      expect(found, control.id).toEqual(new Set([control.section]))
    }

    for (const id of ['team-i-manage']) {
      const nodes = [...host.querySelectorAll(`[data-site-control="${id}"]`)]
      expect(nodes).toHaveLength(1)
      expect(nodes[0]?.getAttribute('data-chunk')).toBe('4')
    }

    const legendFields = new Set(['email', 'tagline', 'member-team', 'team-i-manage', 'about-title', 'about-story', 'about-photo', 'photo-caption', 'smart-frame', 'reveal-video', 'reveal-caption', 'about-video', 'video-caption', 'signup-switch', 'discount-code', 'discount-offer', 'discount-message'])
    const fields = [...host.querySelectorAll('[data-site-field]')]
    expect(fields.length).toBeGreaterThan(0)
    for (const field of fields) {
      const id = field.getAttribute('data-site-field') ?? ''
      if (legendFields.has(id) || id.startsWith('social-')) continue
      expect(field.textContent, id).toContain('Shows on your site:')
    }
    expect(host.textContent).toContain('Shows on your site: Every Shop button on your site')
    expect(host.textContent).toContain('Your email shows on the Join page. The tagline and team line appear in small print on your site.')
    expect(host.textContent).not.toContain('Open Calendar')
    const signupDialog = host.querySelector('[aria-labelledby="site-signup-title"]')!
    expect(signupDialog.textContent).toContain('My Website')
    expect(signupDialog.textContent).toContain('What it gets your customer')
    expect(signupDialog.textContent).not.toMatch(/\b(?:she|he|they)\b/i)
    expect(host.textContent).toContain('Sign-up discount')
    expect(host.querySelector('[data-site-control="team-settings"]')?.getAttribute('href')).toBe(
      '/nic-nac?section=team-management',
    )
    expect(host.textContent).toContain('Make existing links plain text')
    expect(host.textContent).toContain('This fixes an older ticker link that made a whole message clickable.')
    expect(host.textContent).toContain('Pages on your site')
    expect(host.textContent).toContain('Live pages show on your website. Hidden pages stay in your workspace until you turn them back on.')
    expect(host.textContent).toContain('Socials and Contact Info')
    expect(host.textContent).toContain('Your email, tagline, and social links.')
    expect(host.textContent).toContain('Your email, footer tagline, and social links.')
    expect(host.textContent).toContain('Paste a link, then choose On site or In hero. The preview shows what customers will see.')
    expect(host.textContent).toContain('Customer preview')
    expect(host.textContent).toContain('Your footer, hero buttons, and Watch on TikTok when a TikTok link is saved. It updates as you type.')
    expect(host.textContent).not.toContain('This is what customers use to reach you, plus the short line under your site.')
    expect(host.textContent).not.toContain('Links & other pages')

    const linksDialog = host.querySelector('#site-links-title')?.closest('dialog')
    const lookDialog = host.querySelector('#site-look-title')?.closest('dialog')
    expect(linksDialog?.querySelector('[data-site-control="dance-floor"]')).toBeNull()
    expect(linksDialog?.querySelector('[data-site-control="join-team"]')).toBeNull()
    expect(linksDialog?.querySelector('[data-site-control="live-lineup"]')).toBeNull()
    expect(linksDialog?.querySelector('[data-site-control="show-announcements"]')).toBeNull()
    expect(lookDialog?.querySelector('[data-site-control="show-announcements"]')).not.toBeNull()
    for (const id of ['dance-floor', 'join-team', 'live-lineup', 'team-settings']) {
      const nodes = [...host.querySelectorAll(`[data-site-control="${id}"]`)]
      expect(nodes.length, id).toBeGreaterThan(0)
      for (const node of nodes) expect(node.closest('[data-page-strip]'), id).not.toBeNull()
    }
    const css = readFileSync('app/nic-nac/components/DashboardPlaceholder.module.css', 'utf8')
    expect(css).toContain('grid-template-columns: repeat(2, minmax(0, 1fr))')
    expect(css).toContain('@media (min-width: 640px)')
    expect(css).toContain('grid-template-columns: 110px minmax(0, 1fr)')
    expect(css).not.toMatch(/\.siteHomeGrid \{ display: grid; grid-template-columns: repeat\(4/)
  })

  it('counts Off as ready and keeps the dimmed discount controls editable', async () => {
    await renderCard({ ...ready, signupDiscountEnabled: false, signupDiscountOffer: '10% off' })
    const discountTile = host.querySelector('[data-tile-art="signup"]')?.closest('article')
    const section = host.querySelector('#site-section-signup')!
    const dimmed = section.querySelector('[data-discount-off="true"]')!
    expect(host.textContent).toContain('4 of 4 ready')
    expect(discountTile?.textContent).toContain('Off')
    expect(dimmed.querySelector('[data-site-control="discount-code"]')).toBeTruthy()
    expect(dimmed.querySelectorAll('input[type="radio"]')).toHaveLength(4)
    expect(dimmed.querySelector('details')?.open).toBe(true)
    expect(dimmed.querySelector('[disabled], [inert]')).toBeNull()
    expect(dimmed.querySelector('[data-site-control="signup-switch"]')).toBeNull()
    expect(dimmed.textContent).toContain('Customers will see the code once you turn this on.')
    expect(dimmed.textContent).toContain('1. On the sign-up card')
    expect(dimmed.textContent).not.toContain('Sign up today for')
    expect(dimmed.textContent).not.toContain('2. Right after your customer joins')
    expect(dimmed.querySelector('code')).toBeNull()
  })

  it('matches the public offer punctuation, confirmation label, and blank-offer fallback', async () => {
    const draft = { ...ready, signupDiscountOffer: '15% off.', signupDiscountMessage: '' }
    const readPreview = () => host.querySelector('#site-section-signup [data-has-code="true"]')!
    await renderCard(draft)
    expect(readPreview().textContent).toContain('Sign up today for a one-time 15% off.')
    expect(readPreview().textContent).not.toContain('15% off..')
    expect(readPreview().textContent).toContain(presentSignupDiscount(draft)?.label)
    expect(readPreview().querySelector('code')?.textContent).toBe(draft.signupDiscountCode)
    expect(readPreview().querySelector('button')?.textContent).toBe('Copy')
    expect(host.querySelector('#site-section-signup details')?.open).toBe(false)

    await renderCard({ ...draft, signupDiscountOffer: '' })
    expect(readPreview().textContent).toContain('Sign up today for a one-time thank-you discount.')
    expect(readPreview().textContent).toContain('Your discount code')

    const withNote = { ...draft, signupDiscountMessage: 'Thanks for joining!' }
    await renderCard(withNote)
    expect(readPreview().textContent).toContain(presentSignupDiscount(withNote)?.label)
    expect(host.querySelector('#site-section-signup details')?.open).toBe(true)
  })

  it('starts with no selected offer, reveals custom input, and saves exact presets', async () => {
    const initial = { ...ready, signupDiscountOffer: '' }
    const patches: Partial<SiteSettingsDraft>[] = []
    function Harness() {
      const [draft, setDraft] = useState<SiteSettingsDraft>(initial)
      return createElement(SiteSettingsCard, {
        state: { status: 'ready', settings: initial },
        draft,
        onDraftChange: (patch) => {
          patches.push(patch)
          setDraft((current) => ({ ...current, ...patch }))
        },
      })
    }
    await act(async () => root.render(createElement(Harness)))
    const section = host.querySelector('#site-section-signup')!
    const checked = () => section.querySelector('input[type="radio"]:checked')?.parentElement?.textContent
    const offerInput = () => section.querySelector('[data-site-control="discount-offer"]')
    const chips = [...section.querySelectorAll<HTMLInputElement>('input[type="radio"]')]
    expect(checked()).toBeUndefined()
    expect(offerInput()).toBeNull()
    expect(patches).toEqual([])

    await act(async () => chips[3].click())
    expect(checked()).toBe('Something else…')
    expect(offerInput()?.getAttribute('maxlength')).toBe('40')
    expect(patches).toEqual([])
    for (const [index, offer] of ['10% off', '15% off', 'Free shipping'].entries()) {
      await act(async () => chips[index].click())
      expect(checked()).toBe(offer)
      expect(patches.at(-1)).toEqual({ signupDiscountOffer: offer })
      expect(offerInput()).toBeNull()
    }
  })

  it('shows the missing-code error for an On draft and reports the held save', async () => {
    await renderCard({ ...ready, signupDiscountCode: '' }, {
      actionState: {
        pending: false,
        error: null,
        helperMessage: 'Saved, except Discount code',
        heldFieldId: 'my-website-discount-code',
      },
    })
    const dialog = host.querySelector('[aria-labelledby="site-signup-title"]')!
    expect(host.textContent).toContain('3 of 4 ready')
    expect(dialog.querySelector('[data-site-control="discount-code"]')?.getAttribute('aria-invalid')).toBe('true')
    expect(dialog.textContent).toContain('Use 1 to 40 letters, numbers, or hyphens. No spaces or underscores.')
    expect(dialog.querySelector('footer')?.textContent).toContain('Saved, except Discount code')
    expect(dialog.querySelector('footer')?.textContent).not.toContain('All changes saved')
    expect(dialog.querySelector('code')).toBeNull()
  })

  it('counts seven checklist items and opens the store link when two are left', async () => {
    const draft = gapsDraft()
    const items = buildSiteSetupChecklist(draft)
    expect(items).toHaveLength(7)
    expect(items.map((item) => item.label)).toEqual([
      'Business name',
      'Your first name',
      'Store link',
      'Big headline',
      'About story',
      'About photo',
      'At least one social link',
    ])
    expect(siteSetupRemaining(items).map((item) => item.id)).toEqual(['store-link', 'about-photo'])
    expect(siteSectionStatus({ section: 'top-bar', checklist: items, draft })).toBe('Fix 1')
    expect(siteSectionStatus({ section: 'about', checklist: items, draft })).toBe('Add photo')

    await renderCard(draft)
    expect(host.textContent).toContain('2 of 4 ready')
    expect(host.textContent).toContain('Needs 1 thing')
    expect(host.querySelector('#site-section-top-bar #my-website-shop-link')).not.toBeNull()
    expect(host.querySelector('#site-section-about')).not.toBeNull()
  })

  it('hides the plain-text cleanup until an old link exists, and keeps the Britt switch Britt-only', async () => {
    await renderCard({ ...ready, tickerText: 'Live tonight' }, { britt: false })
    expect(host.querySelector('[data-site-control="plain-text-links"]')).toBeNull()
    expect(host.querySelector('[data-site-control="britt-about-section"]')).toBeNull()
    expect(host.textContent).not.toContain('Show the About Brittany and Sparkle Moments section')
  })

  it('sends a page switch through the same draft save and keeps the early-access Join gate', async () => {
    const seen: Array<Partial<SiteSettingsDraft>> = []
    function Harness() {
      const [draft, setDraft] = useState<SiteSettingsDraft>({ ...ready, joinTeamAccessEnabled: false })
      return createElement(SiteSettingsCard, {
        state: { status: 'ready', settings: { ...ready, joinTeamAccessEnabled: false } },
        draft,
        onDraftChange: (patch) => {
          seen.push(patch)
          setDraft((current) => ({ ...current, ...patch }))
        },
      })
    }
    await act(async () => {
      root.render(createElement(Harness))
    })
    const dance = host.querySelector('[data-site-control="dance-floor"]') as HTMLInputElement
    const join = host.querySelector('[data-site-control="join-team"]') as HTMLInputElement
    expect(join.disabled).toBe(true)
    await act(async () => {
      dance.click()
    })
    expect(seen.at(-1)).toMatchObject({ danceFloorVisible: false })
    expect(host.querySelector('[data-site-control="dance-floor"]')).toBeTruthy()
  })

  it('gates the signed-out layout harness to development and Smoke', () => {
    expect(isMyWebsiteLayoutHarnessEnabled({ NODE_ENV: 'development' })).toBe(true)
    expect(isMyWebsiteLayoutHarnessEnabled({ NODE_ENV: 'production', SPARKLE_ENVIRONMENT: 'smoke' })).toBe(true)
    expect(isMyWebsiteLayoutHarnessEnabled({ NODE_ENV: 'production', SPARKLE_ENVIRONMENT: 'live' })).toBe(false)
    const page = readFileSync('app/dev/my-website-layout-harness/page.tsx', 'utf8')
    expect(page).toContain('isMyWebsiteLayoutHarnessEnabled')
    expect(page).toContain('notFound')
  })
})
