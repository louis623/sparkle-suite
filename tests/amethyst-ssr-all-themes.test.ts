import { afterEach, expect, it, vi } from 'vitest'
import { readFileSync, existsSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { AMETHYST_APPEARANCE_PRESET_IDS } from '@/lib/amethyst/appearance-presets'
import { HERO_MOTION_THEMES } from '@/lib/amethyst/hero-motion-config'
import { earlyHomepageControls } from '@/lib/amethyst/hero-motion-controls'
import { homepageSmokeReview, SSR_REVIEW_LAYOUTS } from '@/lib/amethyst/homepage-smoke-review'
import { renderHomepageFirstPaint } from '@/lib/amethyst/homepage-first-paint'
import { buildAmethystHomepageBootstrapScript, defaultAmethystHomepageTemplateData as homepage } from '@/lib/amethyst/homepage-template-data'
import { defaultAmethystJoinTemplateData as join } from '@/lib/amethyst/join-template-data'
import { defaultAmethystTradeTemplateData as trade } from '@/lib/amethyst/trade-template-data'

const source = readFileSync('public/amethyst/Homepage.html', 'utf8')
afterEach(() => vi.unstubAllEnvs())

it('covers every preset with existing CSS, scripts, art and motion assets', () => {
  expect(Object.keys(HERO_MOTION_THEMES).sort()).toEqual([...AMETHYST_APPEARANCE_PRESET_IDS].sort())
  for (const theme of Object.values(HERO_MOTION_THEMES)) {
    for (const css of theme.css) expect(existsSync('public/amethyst/' + css), css).toBe(true)
    if (theme.script) expect(existsSync('public/amethyst/' + theme.script)).toBe(true)
    for (const asset of [theme.poster, theme.src].filter(Boolean)) expect(existsSync('public' + asset), asset).toBe(true)
  }
})

for (const preset of AMETHYST_APPEARANCE_PRESET_IDS) {
  for (const [layout, publicSiteVariant] of Object.entries(SSR_REVIEW_LAYOUTS)) {
    it(`server renders ${preset} / ${layout}, ignoring saved Still without fallback`, async () => {
      const saved = { ...homepage, heroMotion: 'still', publicSiteVariant }
      const bootstrap = buildAmethystHomepageBootstrapScript(saved, [], preset, { targeted: true })
      const html = await renderHomepageFirstPaint(source, { homepage: saved, join, trade, appearancePreset: preset }, new URL('https://sparkle-suite-smoke.vercel.app/dudesfizzfest'), bootstrap)
      const kitchenBespoke = layout === 'bling_kitchen' && preset !== 'halloween_pumpkin_cat'
      // Christmas scenes have a dedicated idle/visibility-aware controller.
      if (preset === 'silver_bells') {
        expect(html).toContain('data-customer-theme="silver_bells"')
        expect(html).toContain('data-server-rendered="true"')
        expect(html.match(/<h1\b/g)).toHaveLength(1)
        expect(html).toContain('data-ssr-style="silver-bells.css"')
        expect(html).toContain('/ssr-motion/silver-bells.js')
        expect(html).not.toContain('sb-mute-toggle')
        expect(html).not.toContain('>Mute</button>')
        expect(html).not.toContain('>Enable music</button>')
        if (layout === 'standard') {
          expect(html).toContain('data-ssr-hero="silver_bells"')
          expect(html).toContain('class="sb-controls"')
          expect(html).toMatch(/<button[^>]*class="sb-toggle"[^>]*>Play animation<\/button>/)
          expect(html).toContain('>Play music</button>')
          expect(html).toContain('Kevin MacLeod')
          expect(html).toContain('CC BY 4.0')
          expect(html.match(/data-hero-motion-toggle=""/g)).toHaveLength(1)
          expect(html).toContain('hero-poster-phone.webp')
          expect(html).not.toMatch(/<video[^>]*\ssrc="/)
        } else if (layout === 'mile_high_fizz') {
          expect(html).toContain('class="mhf-hero"')
          expect(html).not.toContain('class="mhf-hero-video"')
          expect(html).not.toContain('>Play music</button>')
        } else if (layout === 'britt_with_bling') {
          expect(html).toContain('class="bwb-hero"')
          expect(html).not.toContain('class="bwb-hero-image"')
          expect(html).not.toContain('>Play music</button>')
        } else {
          expect(html).toContain('class="bk-home-hero"')
          expect(html).not.toContain('data-hero-motion-toggle=""')
          expect(html).not.toContain('>Play music</button>')
        }
        return
      }
      if (preset === 'christmas_jewelry_workshop' || preset === 'starlight_christmas_hollow' || preset === 'macies_christmas_globe') {
        expect(html).toContain(`data-customer-theme="${preset}"`)
        expect(html).toContain('data-server-rendered="true"')
        expect(html.match(/<h1\b/g)).toHaveLength(1)
        expect(html).toContain('hero-poster-phone.webp')
        expect(html).not.toMatch(/<video[^>]*\ssrc="/)
        if (preset === 'christmas_jewelry_workshop') {
          expect(html).toContain('/ssr-motion/christmas-jewelry-workshop.js')
          if (layout === 'standard') {
            expect(html).toContain('data-hero-motion="on"')
            expect(html).toMatch(/<button[^>]*class="cjw-toggle"[^>]*>Play animation<\/button>/)
          }
        } else {
          expect(html).toContain('/ssr-motion/starlight-christmas-hollow.js')
        }
        return
      }
      const bespoke = (layout === 'mile_high_fizz' || layout === 'britt_with_bling') && preset !== 'halloween_pumpkin_cat'
      if (kitchenBespoke) {
        const framed = Boolean(saved.heroImageUrl) && !/halloween|gnome|neon|gilded|unicorn|am01|rose|pearl|witch/i.test(preset)
        expect(html).toContain(`class="${framed ? 'bkf-hero' : 'bk-home-hero'}"`)
        expect(html).not.toContain('data-ssr-hero=')
        expect(html).not.toMatch(/<section class="hp-hero"/)
        expect(html).not.toContain('data-hero-motion-toggle=""')
      } else if (bespoke) expect(html).toContain(`class="${layout === 'britt_with_bling' ? 'bwb' : 'mhf'}-hero"`)
      else expect(html).toContain(`data-ssr-hero="${preset}"`)
      expect(html).toContain('data-server-rendered="true"')
      expect(html.match(/<h1\b/g)).toHaveLength(1)
      if (bespoke) {
        if (layout === 'mile_high_fizz' && preset === 'gilded_autumn') expect(html.match(/data-hero-motion-toggle=""/g)).toHaveLength(1)
        else expect(html).not.toContain('data-hero-motion-toggle=""')
        expect(html).not.toMatch(/<section class="hp-hero"/)
        if (preset === 'gnome_garden') expect(html).toContain('class="gg-decoration"')
        if (layout === 'britt_with_bling') expect(html).toContain('class="bwb-hero-image"')
        else if (preset === 'gilded_autumn') {
          expect(html).toContain('data-hero-video-src="/amethyst/skins/gilded-autumn/hero-motion.mp4"')
          expect(html).not.toContain('class="mhf-hero-video"')
        }
        else expect(html).toMatch(/<video[^>]*class="mhf-hero-video"[^>]*preload="metadata"/)
      } else if (!kitchenBespoke) {
        expect(html.match(/data-hero-motion-toggle=""/g)).toHaveLength(1)
        expect(html).toContain('>Pause animation</button>')
        if (HERO_MOTION_THEMES[preset].sound) expect(html).toContain('>Enable ' + HERO_MOTION_THEMES[preset].sound + '</button>')
        if (preset === 'sunset_beach') expect(html.indexOf('class="beach-motion-controls"')).toBeLessThan(html.indexOf('class="hp-hero-media"'))
      }
      for (const css of HERO_MOTION_THEMES[preset].css) expect(html).toContain(css)
      expect(html).toContain('data-ssr-style="homepage.css"')
      expect(html).not.toMatch(/<link\b[^>]*rel="stylesheet"/)
      if (HERO_MOTION_THEMES[preset].script) expect(html).toMatch(new RegExp(`<script defer src="[^\"]*${HERO_MOTION_THEMES[preset].script}`))
      if (!bespoke && !kitchenBespoke && HERO_MOTION_THEMES[preset].kind === 'video') {
        const video = html.match(/<video\b[^>]*data-hero-video=""[^>]*>/)?.[0]
        for (const attribute of ['muted', 'playsinline', 'loop']) expect(video).toMatch(new RegExp(`\\s${attribute}=""`, 'i'))
        expect(video).not.toMatch(/\sautoplay/)
        const still = html.match(/<img\b[^>]*data-hero-still=""[^>]*>/)?.[0]
        expect(still).toContain(`src="${preset === 'sunset_beach' ? '/amethyst/ssr-images/sunset-beach-hero-approved-1080.webp' : HERO_MOTION_THEMES[preset].poster}"`)
        expect(video).toContain(`data-hero-video-src="${HERO_MOTION_THEMES[preset].src}"`)
        expect(video).toContain('preload="none"')
        expect(video).not.toMatch(/\ssrc=/)
        if (preset === 'amethyst') expect(video).toContain('poster="/amethyst/skins/am01-unicorn/opening-poster.webp"')
        else expect(video).not.toMatch(/\sposter=/)
      }
      expect(html).not.toMatch(/react\.development|babel|data-template-src=/)
      expect(saved.heroMotion).toBe('still')
    })
  }
}

it('starts muted before play, never inserts a loop rest, and retains early visitor pause', async () => {
  const listeners = new Map<string, () => void>()
  const video = { muted: false, defaultMuted: false, loop: false, paused: true,
    addEventListener: vi.fn(), play: vi.fn(() => { expect(video.muted).toBe(true); video.paused = false; return Promise.resolve() }),
    pause: vi.fn(() => { video.paused = true }) }
  const button = { textContent: '', style: { minInlineSize: '' }, getBoundingClientRect: () => ({ width: 120 }), setAttribute: vi.fn(), addEventListener: (name: string, listener: () => void) => listeners.set(name, listener) }
  const hero = { dataset: {} as Record<string, string>, querySelector: (selector: string) => selector.includes('motion-toggle') ? button : selector.includes('hero-video') ? video : null }
  const window: { sparkleStartHeroMotion?: () => void; matchMedia: () => unknown } = { matchMedia: () => ({ matches: false, addEventListener() {} }) }
  runInNewContext(earlyHomepageControls, { window, document: { hidden: true, querySelectorAll: () => [hero] }, Promise })
  await Promise.resolve(); await Promise.resolve()
  expect(video.play).toHaveBeenCalledOnce()
  expect(video.loop).toBe(true)
  expect(video.pause).not.toHaveBeenCalled()
  listeners.get('click')!({ preventDefault() {} } as never)
  expect(video.pause).toHaveBeenCalledOnce()
  expect(button.textContent).toBe('Play animation')
  window.sparkleStartHeroMotion!()
  expect(button.textContent).toBe('Play animation')
  expect(video.play).toHaveBeenCalledOnce()
  expect(earlyHomepageControls).not.toMatch(/setTimeout|setInterval|ended|IntersectionObserver/)
})

it.each(['dudesfizzfest', 'milehighfizz'])('guards review overrides for %s; normal URL uses saved theme', slug => {
  const data = { appearancePreset: 'sunset_beach' as const, homepage, join, trade }
  const url = new URL(`https://fixture.vercel.app/${slug}?ssrReviewTheme=pearl_rose&ssrReviewLayout=mile_high_fizz`)
  vi.stubEnv('VERCEL_ENV', 'preview'); vi.stubEnv('VERCEL_PROJECT_ID', 'prj_VTY0rpz2O3VBJqJv69iBz8tzLexQ')
  vi.stubEnv('NEXT_PUBLIC_SPARKLE_ENVIRONMENT', 'smoke'); vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://pukemqiwlyqmyytxkdmo.supabase.co')
  expect(homepageSmokeReview(data, url, slug).appearancePreset).toBe('pearl_rose')
  const themeOnly = homepageSmokeReview(data, new URL(url.origin + url.pathname + '?ssrReviewTheme=neon_butterfly'), slug)
  expect(themeOnly.appearancePreset).toBe('neon_butterfly')
  expect(themeOnly.homepage.publicSiteVariant).toBe(homepage.publicSiteVariant)
  expect(themeOnly.trade.publicSiteVariant).toBe(homepage.publicSiteVariant)
  expect(themeOnly.join.publicSiteVariant).toBe(homepage.publicSiteVariant)
  expect(homepageSmokeReview(data, new URL(url.origin + url.pathname), slug)).toBe(data)
  for (const otherSlug of ['blingkitchen', 'brittwithbling', 'otherrep', 'MileHighFizz', 'milehighfizz-extra', '', null, undefined]) {
    expect(homepageSmokeReview(data, url, otherSlug)).toBe(data)
  }
  for (const query of ['ssrReviewTheme=invalid', 'ssrReviewTheme=gilded_autumn&ssrReviewLayout=invalid', 'ssrReviewLayout=mile_high_fizz']) {
    expect(homepageSmokeReview(data, new URL(url.origin + url.pathname + '?' + query), slug)).toBe(data)
  }
  for (const [key, value] of [['VERCEL_ENV', 'production'], ['VERCEL_PROJECT_ID', 'other'], ['NEXT_PUBLIC_SUPABASE_URL', 'https://other.supabase.co'], ['NEXT_PUBLIC_SPARKLE_ENVIRONMENT', 'live']]) {
    const original = process.env[key]; vi.stubEnv(key, value)
    expect(homepageSmokeReview(data, url, slug)).toBe(data)
    vi.stubEnv(key, original)
  }
})
