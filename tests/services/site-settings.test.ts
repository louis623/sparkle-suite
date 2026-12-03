import { describe, expect, it, vi } from 'vitest'
import { TikTokShortLinkError } from '@/lib/public-site/tiktok-short-link'

const { resolveTikTokShortVideoUrlMock } = vi.hoisted(() => ({
  resolveTikTokShortVideoUrlMock: vi.fn(),
}))

vi.mock('@/lib/public-site/tiktok-short-link', () => {
  class TikTokShortLinkError extends Error {
    constructor(message?: string) {
      super(message ?? 'TikTok short link did not resolve to a public video')
      this.name = 'TikTokShortLinkError'
    }
  }

  return {
    TikTokShortLinkError,
    resolveTikTokShortVideoUrl: resolveTikTokShortVideoUrlMock,
  }
})

import {
  getSiteSettingsDashboard,
  normalizePublicSiteMediaSlots,
  normalizePublicSiteMediaSlotsForSave,
  updateSiteSettingsDashboard,
} from '@/lib/services/site-settings'

function makeSelectSingle(response: { data: unknown; error: unknown }) {
  const single = vi.fn().mockResolvedValue(response)
  const maybeSingle = vi.fn().mockResolvedValue(response)
  const eq = vi.fn(() => ({ single, maybeSingle }))
  const select = vi.fn(() => ({ eq }))

  return {
    api: { select },
    spies: { select, eq, single, maybeSingle },
  }
}

function makeUpsertSingle(response: { data: unknown; error: unknown }) {
  const single = vi.fn().mockResolvedValue(response)
  const select = vi.fn(() => ({ single }))
  const upsert = vi.fn(() => ({ select }))

  return {
    api: { upsert },
    spies: { upsert, select, single },
  }
}

function makeUpdateSingle(response: { data: unknown; error: unknown }) {
  const single = vi.fn().mockResolvedValue(response)
  const select = vi.fn(() => ({ single }))
  const eq = vi.fn(() => ({ select }))
  const update = vi.fn(() => ({ eq }))

  return {
    api: { update },
    spies: { update, eq, select, single },
  }
}

describe('site settings service', () => {
  it('accepts TikTok embed markup and stores the canonical video URL', () => {
    expect(
      normalizePublicSiteMediaSlots(
        [
          {
            key: 'about_2',
            caption: 'Live reveal',
            imageUrl: '',
            videoUrl:
              '<blockquote class="tiktok-embed" cite="https://www.tiktok.com/@sparkle/video/7412345678901234567" data-video-id="7412345678901234567"></blockquote>',
          },
        ],
        { rejectInvalidUrls: true },
      ),
    ).toEqual([
      { key: 'showcase', caption: '', imageUrl: '', videoUrl: '' },
      {
        key: 'about_1',
        caption: '',
        imageUrl: '',
        videoUrl: '',
      },
      {
        key: 'about_2',
        caption: 'Live reveal',
        imageUrl: '',
        videoUrl:
          'https://www.tiktok.com/@sparkle/video/7412345678901234567',
      },
      { key: 'about_3', caption: '', imageUrl: '', videoUrl: '' },
      { key: 'about_4', caption: '', imageUrl: '', videoUrl: '' },
    ])
  })

  it('retains public Instagram and Facebook video links for their allowlisted players', () => {
    expect(
      normalizePublicSiteMediaSlots(
        [
          {
            key: 'about_2',
            videoUrl: 'https://www.instagram.com/reel/C7Example_9/',
          },
          {
            key: 'about_3',
            videoUrl: 'https://www.facebook.com/example/videos/123456789012345/',
          },
        ],
        { rejectInvalidUrls: true },
      ),
    ).toMatchObject([
      { key: 'showcase', videoUrl: '' },
      { key: 'about_1', videoUrl: '' },
      { key: 'about_2', videoUrl: 'https://www.instagram.com/reel/C7Example_9/' },
      {
        key: 'about_3',
        videoUrl: 'https://www.facebook.com/example/videos/123456789012345/',
      },
      { key: 'about_4', videoUrl: '' },
    ])
  })

  it('rejects invalid media text instead of silently reporting it as saved', () => {
    expect(() =>
      normalizePublicSiteMediaSlots(
        [
          {
            key: 'about_2',
            caption: 'Broken clip',
            imageUrl: '',
            videoUrl: 'not a URL or embed',
          },
        ],
        { rejectInvalidUrls: true },
      ),
    ).toThrow('about_2 video URL or embed code is invalid')
  })

  it('rejects video hosts that do not have a supported customer-site player', () => {
    expect(() =>
      normalizePublicSiteMediaSlots(
        [{ key: 'about_2', videoUrl: 'https://example.com/short-video' }],
        { rejectInvalidUrls: true },
      ),
    ).toThrow('about_2 video URL or embed code is invalid')
  })

  it('resolves TikTok share links in every About short video slot', async () => {
    resolveTikTokShortVideoUrlMock.mockReset()
    resolveTikTokShortVideoUrlMock.mockImplementation(async (value: string) => {
      if (value === 'https://www.tiktok.com/t/ZPLAqbfCY/') {
        return 'https://www.tiktok.com/@sparklesuiteandfinder/video/7690739569876094239'
      }
      if (value === 'https://vm.tiktok.com/ZPLAqv7hL/') {
        return 'https://www.tiktok.com/@sparklesuiteandfinder/video/7698055528752106782'
      }
      if (value === 'https://vt.tiktok.com/ZPLAqbfCY') {
        return 'https://www.tiktok.com/@sparklesuiteandfinder/video/7690739569876094239'
      }
      throw new Error(`unexpected TikTok short link ${value}`)
    })

    const slots = await normalizePublicSiteMediaSlotsForSave([
      { key: 'about_2', videoUrl: 'https://www.tiktok.com/t/ZPLAqbfCY/' },
      { key: 'about_3', videoUrl: 'https://vm.tiktok.com/ZPLAqv7hL/' },
      { key: 'about_4', videoUrl: 'https://vt.tiktok.com/ZPLAqbfCY' },
      { key: 'showcase', videoUrl: 'https://www.instagram.com/reel/C7Example_9/' },
    ])

    expect(slots).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          key: 'about_2',
          videoUrl: 'https://www.tiktok.com/@sparklesuiteandfinder/video/7690739569876094239',
        }),
        expect.objectContaining({
          key: 'about_3',
          videoUrl: 'https://www.tiktok.com/@sparklesuiteandfinder/video/7698055528752106782',
        }),
        expect.objectContaining({
          key: 'about_4',
          videoUrl: 'https://www.tiktok.com/@sparklesuiteandfinder/video/7690739569876094239',
        }),
        expect.objectContaining({
          key: 'showcase',
          videoUrl: 'https://www.instagram.com/reel/C7Example_9/',
        }),
      ]),
    )
    expect(resolveTikTokShortVideoUrlMock).toHaveBeenCalledTimes(3)
  })

  it('stores a full TikTok video URL unchanged without resolving it', async () => {
    resolveTikTokShortVideoUrlMock.mockClear()
    const videoUrl =
      'https://www.tiktok.com/@sparklesuiteandfinder/video/7690739569876094239?is_from_webapp=1&sender_device=pc'

    const slots = await normalizePublicSiteMediaSlotsForSave([
      { key: 'about_2', videoUrl },
    ])

    expect(slots.find((slot) => slot.key === 'about_2')?.videoUrl).toBe(videoUrl)
    expect(resolveTikTokShortVideoUrlMock).not.toHaveBeenCalled()
  })

  it('tells the rep to copy the full video link when a TikTok share link is not a video', async () => {
    resolveTikTokShortVideoUrlMock.mockRejectedValue(new TikTokShortLinkError())

    await expect(
      normalizePublicSiteMediaSlotsForSave([
        {
          key: 'about_3',
          videoUrl: 'https://www.tiktok.com/t/ZPLAqv7hL/',
        },
      ]),
    ).rejects.toMatchObject({
      userMessage: 'About short video 2: Open the TikTok and copy the full video link.',
    })
  })

  it('rejects TikTok photo posts because the customer-site player needs a video id', () => {
    expect(() =>
      normalizePublicSiteMediaSlots(
        [
          {
            key: 'showcase',
            videoUrl: 'https://www.tiktok.com/@brittwithbling/photo/7680907837425388814',
          },
        ],
        { rejectInvalidUrls: true },
      ),
    ).toThrow('showcase video URL or embed code is invalid')
  })

  it('preserves explicit media removal and Brittany section visibility state', () => {
    expect(
      normalizePublicSiteMediaSlots([
        {
          key: 'showcase',
          videoUrl: '',
          isVisible: false,
        },
        {
          key: 'about_1',
          imageUrl: 'https://www.yoursparklesuite.com/britt-with-bling/hero.jpeg',
          isVisible: true,
          sectionVisible: true,
        },
      ]),
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ key: 'showcase', videoUrl: '', isVisible: false }),
        expect.objectContaining({
          key: 'about_1',
          imageUrl: 'https://www.yoursparklesuite.com/britt-with-bling/hero.jpeg',
          isVisible: true,
          sectionVisible: true,
        }),
      ]),
    )
  })

  it('returns rep profile data with safe defaults when site settings row is missing', async () => {
    const admin = await import('@/lib/supabase/admin')
    const { tiktokTestClient } = await import('../fixtures/tiktok-test-client')
    const siteSettingsChain = makeSelectSingle({ data: null, error: null })
    const repsChain = makeSelectSingle({
      data: {
        display_name: 'Louis',
        business_name: 'Sparkle by Sasha',
        email: 'louis@example.com',
        phone: '+19045551234',
        shop_link: null,
        social_handles: {
          instagram: '@sparklebysasha',
        },
      },
      error: null,
    })

    const supabase = {
      rpc: vi.fn().mockResolvedValue({ data: true, error: null }),
      from: vi.fn((table: string) => {
        if (table === 'site_settings') return siteSettingsChain.api
        if (table === 'reps') return repsChain.api
        throw new Error(`Unexpected table ${table}`)
      }),
    }

    const gateOff = tiktokTestClient({}, { tiktok_hosted_video_enabled: false })
    const spy = vi.spyOn(admin, 'createAdminClient').mockReturnValue(gateOff.client)
    const result = await getSiteSettingsDashboard(supabase as never, 'rep-1')
      .finally(() => spy.mockRestore())

    expect(result).toEqual({
      displayName: 'Louis',
      businessName: 'Sparkle by Sasha',
      email: 'louis@example.com',
      phone: '+19045551234',
      profilePhotoUrl: '',
      profilePhotoFraming: {
        focusX: 50,
        focusY: 38,
        zoom: 1,
        rotation: 0,
      },
      shopLink: '',
      recruitingLink: '',
      bannerText: '',
      bannerVisible: false,
      tickerText: '',
      tickerVisible: false,
      danceFloorVisible: true,
      liveLineupVisible: true,
      tagline: '',
      heroHeadline: '',
      heroSubtitle: '',
      heroImageUrl: '',
      heroAnimationType: 'sparkle_rise',
      heroMotionApplies: true,
      heroMotionMode: 'choices',
      grandfatheredHeadlineFallback: false,
      teamName: '',
      memberTeamName: '',
      joinTeamAccessEnabled: true,
      showJoinPage: true,
      customerSiteTemplate: 'amethyst',
      appearancePreset: 'sparkle_suite_morganite',
      aboutHeading: '',
      aboutSubheading: '',
      socialVisibility: {},
      socialHandles: {
        instagram: '@sparklebysasha',
      },
      aboutNarrative: '',
      homepageMediaSlots: [
        { key: 'showcase', caption: '', imageUrl: '', videoUrl: '' },
        { key: 'about_1', caption: '', imageUrl: '', videoUrl: '' },
        { key: 'about_2', caption: '', imageUrl: '', videoUrl: '' },
        { key: 'about_3', caption: '', imageUrl: '', videoUrl: '' },
        { key: 'about_4', caption: '', imageUrl: '', videoUrl: '' },
      ],
    })
  })

  it.each([[0.3, 0.4], [0.6, 0.6], [2.5, 2]])(
    'normalizes saved lead-card zoom %s to %s',
    async (zoom, expected) => {
      const admin = await import('@/lib/supabase/admin')
      const { tiktokTestClient } = await import('../fixtures/tiktok-test-client')
      const site = makeSelectSingle({ data: null, error: null })
      const reps = makeSelectSingle({ data: { profile_photo_framing: { zoom } }, error: null })
      const supabase = {
        rpc: vi.fn().mockResolvedValue({ data: true, error: null }),
        from: vi.fn((table: string) => table === 'reps' ? reps.api : site.api),
      }
      const gateOff = tiktokTestClient({}, { tiktok_hosted_video_enabled: false })
      const spy = vi.spyOn(admin, 'createAdminClient').mockReturnValue(gateOff.client)
      const result = await getSiteSettingsDashboard(supabase as never, 'rep-1')
        .finally(() => spy.mockRestore())
      expect(result.profilePhotoFraming?.zoom).toBe(expected)
    },
  )

  it('upserts site settings, updates rep profile fields, and trims empty social handles', async () => {
    const siteSettingsChain = makeUpsertSingle({
      data: {
        banner_text: 'Going live tonight',
        banner_visible: true,
        ticker_text: 'Fresh reveals every Tuesday',
        ticker_visible: true,
        tagline: 'Live sparkle, zero stress.',
        hero_headline: 'A little wonder, a lot of sparkle.',
        hero_subtitle: 'Settle in for live reveals and friendly faces.',
        hero_image_url: 'https://cdn.example.com/hero.jpg',
        hero_animation_type: 'soft_glow',
        team_name: 'Moonstone Squad',
        recruiting_link: 'https://bombparty.com/sparkle-by-sasha/packs',
        show_join_page: false,
        customer_site_template: 'amethyst',
        appearance_preset: 'rose_gold',
        about_narrative: 'A little about our reveal community.',
        homepage_media_slots: [
          {
            key: 'showcase',
            caption: 'Favorite reveal',
            imageUrl: '',
            videoUrl: 'https://www.tiktok.com/@sparkle/video/1',
          },
        ],
      },
      error: null,
    })
    const repsChain = makeUpdateSingle({
      data: {
        display_name: 'Louis',
        business_name: 'Sparkle by Sasha',
        email: 'hello@sparklebysasha.com',
        phone: '+19045551234',
        shop_link: 'https://bombparty.com/shop/sparkle-by-sasha',
        social_handles: {
          instagram: '@sparklebysasha',
          facebook: 'sparklebysasha',
        },
      },
      error: null,
    })

    const supabase = {
      rpc: vi.fn().mockResolvedValue({ data: true, error: null }),
      from: vi.fn((table: string) => {
        if (table === 'site_settings') return siteSettingsChain.api
        if (table === 'reps') return repsChain.api
        throw new Error(`Unexpected table ${table}`)
      }),
    }

    const result = await updateSiteSettingsDashboard(supabase as never, 'rep-1', {
      displayName: 'Louis',
      businessName: 'Sparkle by Sasha',
      email: 'hello@sparklebysasha.com',
      phone: '+19045551234',
      shopLink: 'https://bombparty.com/shop/sparkle-by-sasha',
      bannerText: 'Going live tonight',
      bannerVisible: true,
      tickerText: 'Fresh reveals every Tuesday',
      tickerVisible: true,
      danceFloorVisible: false,
      liveLineupVisible: false,
      tagline: 'Live sparkle, zero stress.',
      heroHeadline: 'A little wonder, a lot of sparkle.',
      heroSubtitle: 'Settle in for live reveals and friendly faces.',
      heroImageUrl: 'https://cdn.example.com/hero.jpg',
      heroAnimationType: 'soft_glow',
      teamName: 'Moonstone Squad',
      recruitingLink: 'https://bombparty.com/sparkle-by-sasha/packs',
      showJoinPage: false,
      customerSiteTemplate: 'not-a-real-template',
      appearancePreset: 'rose_gold',
      aboutNarrative: 'A little about our reveal community.',
      socialHandles: {
        instagram: '@sparklebysasha',
        facebook: 'sparklebysasha',
        tiktok: '   ',
      },
      homepageMediaSlots: [
        {
          key: 'showcase',
          caption: ' Favorite reveal ',
          imageUrl: 'https://cdn.example.com/showcase.jpg',
          videoUrl: 'https://www.tiktok.com/@sparkle/video/1',
        },
      ],
    })

    expect(siteSettingsChain.spies.upsert).toHaveBeenCalledWith(
      {
        rep_id: 'rep-1',
        banner_text: 'Going live tonight',
        banner_visible: true,
        ticker_text: 'Fresh reveals every Tuesday',
        ticker_visible: true,
        dance_floor_visible: false,
        live_lineup_visible: false,
        tagline: 'Live sparkle, zero stress.',
        hero_headline: 'A little wonder, a lot of sparkle.',
        hero_subtitle: 'Settle in for live reveals and friendly faces.',
        hero_image_url: 'https://cdn.example.com/hero.jpg',
        hero_animation_type: 'soft_glow',
        team_name: 'Moonstone Squad',
        recruiting_link: 'https://bombparty.com/sparkle-by-sasha/packs',
        show_join_page: false,
        customer_site_template: 'amethyst',
        appearance_preset: 'rose_gold',
        about_narrative: 'A little about our reveal community.',
        homepage_media_slots: [
          {
            key: 'showcase',
            caption: 'Favorite reveal',
            imageUrl: '',
            videoUrl: 'https://www.tiktok.com/@sparkle/video/1',
          },
          { key: 'about_1', caption: '', imageUrl: '', videoUrl: '' },
          { key: 'about_2', caption: '', imageUrl: '', videoUrl: '' },
          { key: 'about_3', caption: '', imageUrl: '', videoUrl: '' },
          { key: 'about_4', caption: '', imageUrl: '', videoUrl: '' },
        ],
      },
      { onConflict: 'rep_id' },
    )
    expect(repsChain.spies.update).toHaveBeenCalledWith({
      display_name: 'Louis',
      business_name: 'Sparkle by Sasha',
      email: 'hello@sparklebysasha.com',
      phone: '+19045551234',
      shop_link: 'https://bombparty.com/shop/sparkle-by-sasha',
      social_handles: {
        instagram: '@sparklebysasha',
        facebook: 'sparklebysasha',
      },
    })
    expect(result.socialHandles).toEqual({
      instagram: '@sparklebysasha',
      facebook: 'sparklebysasha',
    })
    expect(result.showJoinPage).toBe(false)
    expect(result.heroAnimationType).toBe('soft_glow')
    expect(result.customerSiteTemplate).toBe('amethyst')
    expect(result.appearancePreset).toBe('rose_gold')
    expect(result.shopLink).toBe('https://bombparty.com/shop/sparkle-by-sasha')
    expect(result.recruitingLink).toBe(
      'https://bombparty.com/sparkle-by-sasha/packs',
    )
  })

  it('saves a Join Team lead-card photo onto the existing public profile photo field', async () => {
    const repsChain = makeUpdateSingle({
      data: {
        display_name: 'Kelly',
        business_name: 'Sparkly Butterflies',
        email: 'kelly@example.com',
        phone: null,
        shop_link: null,
        social_handles: {},
        profile_photo_url: 'https://cdn.example.com/public-site-media/kelly.jpg',
      },
      error: null,
    })
    const supabase = {
      rpc: vi.fn().mockResolvedValue({ data: true, error: null }),
      from: vi.fn((table: string) => {
        if (table === 'reps') return repsChain.api
        throw new Error(`Unexpected table ${table}`)
      }),
    }

    const result = await updateSiteSettingsDashboard(supabase as never, 'rep-kelly', {
      profilePhotoUrl: 'https://cdn.example.com/public-site-media/kelly.jpg',
    })

    expect(repsChain.spies.update).toHaveBeenCalledWith({
      profile_photo_url: 'https://cdn.example.com/public-site-media/kelly.jpg',
    })
    expect(result.profilePhotoUrl).toBe(
      'https://cdn.example.com/public-site-media/kelly.jpg',
    )
  })

  it('rejects a recruiting destination outside Bomb Party before writing', async () => {
    const supabase = { rpc: vi.fn().mockResolvedValue({ data: true, error: null }), from: vi.fn() }

    await expect(
      updateSiteSettingsDashboard(supabase as never, 'rep-1', {
        recruitingLink: 'https://example.com/join-me',
      }),
    ).rejects.toMatchObject({ code: 'INVALID_INPUT' })

    expect(supabase.from).not.toHaveBeenCalled()
  })

  it('rejects unsafe Bomb Party store links before writing the rep profile', async () => {
    const supabase = { rpc: vi.fn().mockResolvedValue({ data: true, error: null }), from: vi.fn() }

    await expect(
      updateSiteSettingsDashboard(supabase as never, 'rep-1', {
        shopLink: 'javascript:alert(1)',
      }),
    ).rejects.toMatchObject({ code: 'INVALID_INPUT' })

    expect(supabase.from).not.toHaveBeenCalled()
  })

  it('rejects Kelly\'s private Neon Butterfly skin for other reps before writing', async () => {
    const supabase = { rpc: vi.fn().mockResolvedValue({ data: false, error: null }), from: vi.fn() }

    await expect(
      updateSiteSettingsDashboard(supabase as never, 'another-rep', {
        appearancePreset: 'neon_butterfly',
      }),
    ).rejects.toMatchObject({ code: 'INVALID_INPUT' })

    expect(supabase.from).not.toHaveBeenCalled()
  })

  it('rejects an About narrative longer than 1,200 characters before writing', async () => {
    const supabase = { rpc: vi.fn().mockResolvedValue({ data: true, error: null }), from: vi.fn() }

    await expect(
      updateSiteSettingsDashboard(supabase as never, 'rep-1', {
        aboutNarrative: 'x'.repeat(1201),
      }),
    ).rejects.toMatchObject({ code: 'INVALID_INPUT' })
    expect(supabase.from).not.toHaveBeenCalled()
  })

  it('lets Nic-Nac save only the customer-site appearance preset', async () => {
    const siteSettingsChain = makeUpsertSingle({
      data: {
        banner_text: null,
        banner_visible: false,
        ticker_text: null,
        ticker_visible: false,
        tagline: null,
        hero_image_url: null,
        hero_animation_type: 'sparkle_rise',
        team_name: null,
        show_join_page: true,
        customer_site_template: 'amethyst',
        appearance_preset: 'sparkle_suite_morganite',
      },
      error: null,
    })
    const repsChain = makeSelectSingle({
      data: {
        display_name: 'Jane',
        business_name: "Jane's Sparkle Party",
        email: 'jane@example.com',
        phone: null,
        social_handles: null,
      },
      error: null,
    })

    const supabase = {
      rpc: vi.fn().mockResolvedValue({ data: true, error: null }),
      from: vi.fn((table: string) => {
        if (table === 'site_settings') return siteSettingsChain.api
        if (table === 'reps') return repsChain.api
        throw new Error(`Unexpected table ${table}`)
      }),
    }

    const result = await updateSiteSettingsDashboard(supabase as never, 'rep-1', {
      appearancePreset: 'sparkle_suite_morganite',
    })

    expect(siteSettingsChain.spies.upsert).toHaveBeenCalledWith(
      {
        rep_id: 'rep-1',
        appearance_preset: 'sparkle_suite_morganite',
      },
      { onConflict: 'rep_id' },
    )
    expect(repsChain.spies.select).toHaveBeenCalled()
    expect(result).toMatchObject({
      displayName: 'Jane',
      businessName: "Jane's Sparkle Party",
      customerSiteTemplate: 'amethyst',
      appearancePreset: 'sparkle_suite_morganite',
    })
  })

  it('normalizes legacy placeholder appearance presets to the Morganite default', async () => {
    const siteSettingsChain = makeUpsertSingle({
      data: {
        banner_text: null,
        banner_visible: false,
        ticker_text: null,
        ticker_visible: false,
        tagline: null,
        hero_image_url: null,
        hero_animation_type: 'sparkle_rise',
        team_name: null,
        show_join_page: true,
        customer_site_template: 'amethyst',
        appearance_preset: 'sparkle_suite_morganite',
      },
      error: null,
    })
    const repsChain = makeSelectSingle({
      data: {
        display_name: 'Jane',
        business_name: "Jane's Sparkle Party",
        email: 'jane@example.com',
        phone: null,
        social_handles: null,
      },
      error: null,
    })

    const supabase = {
      rpc: vi.fn().mockResolvedValue({ data: true, error: null }),
      from: vi.fn((table: string) => {
        if (table === 'site_settings') return siteSettingsChain.api
        if (table === 'reps') return repsChain.api
        throw new Error(`Unexpected table ${table}`)
      }),
    }

    const result = await updateSiteSettingsDashboard(supabase as never, 'rep-1', {
      appearancePreset: 'softGlam',
    })

    expect(siteSettingsChain.spies.upsert).toHaveBeenCalledWith(
      {
        rep_id: 'rep-1',
        appearance_preset: 'sparkle_suite_morganite',
      },
      { onConflict: 'rep_id' },
    )
    expect(result.appearancePreset).toBe('sparkle_suite_morganite')
  })

  it('saves the Sparkle Suite/Morganite skin while keeping the customer-site template Amethyst', async () => {
    const siteSettingsChain = makeUpsertSingle({
      data: {
        banner_text: null,
        banner_visible: false,
        ticker_text: null,
        ticker_visible: false,
        tagline: null,
        hero_image_url: null,
        hero_animation_type: 'sparkle_rise',
        team_name: null,
        show_join_page: true,
        customer_site_template: 'amethyst',
        appearance_preset: 'sparkle_suite_morganite',
      },
      error: null,
    })
    const repsChain = makeSelectSingle({
      data: {
        display_name: 'Jane',
        business_name: "Jane's Sparkle Party",
        email: 'jane@example.com',
        phone: null,
        social_handles: null,
      },
      error: null,
    })

    const supabase = {
      rpc: vi.fn().mockResolvedValue({ data: true, error: null }),
      from: vi.fn((table: string) => {
        if (table === 'site_settings') return siteSettingsChain.api
        if (table === 'reps') return repsChain.api
        throw new Error(`Unexpected table ${table}`)
      }),
    }

    const result = await updateSiteSettingsDashboard(supabase as never, 'rep-1', {
      customerSiteTemplate: 'some-other-template',
      appearancePreset: 'sparkle_suite_morganite',
    })

    expect(siteSettingsChain.spies.upsert).toHaveBeenCalledWith(
      {
        rep_id: 'rep-1',
        customer_site_template: 'amethyst',
        appearance_preset: 'sparkle_suite_morganite',
      },
      { onConflict: 'rep_id' },
    )
    expect(result.customerSiteTemplate).toBe('amethyst')
    expect(result.appearancePreset).toBe('sparkle_suite_morganite')
  })

  it('saves Black Diamond when the customer-facing site skin is submitted', async () => {
    const siteSettingsChain = makeUpsertSingle({
      data: {
        banner_text: null,
        banner_visible: false,
        ticker_text: null,
        ticker_visible: false,
        tagline: null,
        hero_image_url: null,
        hero_animation_type: 'sparkle_rise',
        team_name: null,
        show_join_page: true,
        customer_site_template: 'amethyst',
        appearance_preset: 'black_diamond',
      },
      error: null,
    })
    const repsChain = makeSelectSingle({
      data: {
        display_name: 'Jane',
        business_name: "Jane's Sparkle Party",
        email: 'jane@example.com',
        phone: null,
        social_handles: null,
      },
      error: null,
    })

    const supabase = {
      rpc: vi.fn().mockResolvedValue({ data: true, error: null }),
      from: vi.fn((table: string) => {
        if (table === 'site_settings') return siteSettingsChain.api
        if (table === 'reps') return repsChain.api
        throw new Error(`Unexpected table ${table}`)
      }),
    }

    const result = await updateSiteSettingsDashboard(supabase as never, 'rep-1', {
      customerSiteTemplate: 'some-other-template',
      appearancePreset: 'black_diamond',
    })

    expect(siteSettingsChain.spies.upsert).toHaveBeenCalledWith(
      {
        rep_id: 'rep-1',
        customer_site_template: 'amethyst',
        appearance_preset: 'black_diamond',
      },
      { onConflict: 'rep_id' },
    )
    expect(result.customerSiteTemplate).toBe('amethyst')
    expect(result.appearancePreset).toBe('black_diamond')
  })

  it('saves Rose Gold when the customer-facing site skin is submitted', async () => {
    const siteSettingsChain = makeUpsertSingle({
      data: {
        banner_text: null,
        banner_visible: false,
        ticker_text: null,
        ticker_visible: false,
        tagline: null,
        hero_image_url: null,
        hero_animation_type: 'sparkle_rise',
        team_name: null,
        show_join_page: true,
        customer_site_template: 'amethyst',
        appearance_preset: 'rose_gold',
      },
      error: null,
    })
    const repsChain = makeSelectSingle({
      data: {
        display_name: 'Jane',
        business_name: "Jane's Sparkle Party",
        email: 'jane@example.com',
        phone: null,
        social_handles: null,
      },
      error: null,
    })

    const supabase = {
      rpc: vi.fn().mockResolvedValue({ data: true, error: null }),
      from: vi.fn((table: string) => {
        if (table === 'site_settings') return siteSettingsChain.api
        if (table === 'reps') return repsChain.api
        throw new Error(`Unexpected table ${table}`)
      }),
    }

    const result = await updateSiteSettingsDashboard(supabase as never, 'rep-1', {
      customerSiteTemplate: 'some-other-template',
      appearancePreset: 'rose_gold',
    })

    expect(siteSettingsChain.spies.upsert).toHaveBeenCalledWith(
      {
        rep_id: 'rep-1',
        customer_site_template: 'amethyst',
        appearance_preset: 'rose_gold',
      },
      { onConflict: 'rep_id' },
    )
    expect(result.customerSiteTemplate).toBe('amethyst')
    expect(result.appearancePreset).toBe('rose_gold')
  })

  it.each([
    'midnight_rose',
    'fall_owl_harvest_moon',
    'gobble_and_fizz',
    'pie_please',
    'pearl_rose',
    'rose_champagne',
    'sunset_beach',
    'gilded_autumn',
    'garnet',
    'amber',
    'moonstone',
    'alpine_opal',
    'emerald_garden',
    'gnome_garden',
    'velvet',
    'rose_quartz',
  ] as const)(
    'saves the supported %s customer-facing site skin value',
    async (appearancePreset) => {
      const siteSettingsChain = makeUpsertSingle({
        data: {
          banner_text: null,
          banner_visible: false,
          ticker_text: null,
          ticker_visible: false,
          tagline: null,
          hero_image_url: null,
          hero_animation_type: 'sparkle_rise',
          team_name: null,
          show_join_page: true,
          customer_site_template: 'amethyst',
          appearance_preset: appearancePreset,
        },
        error: null,
      })
      const repsChain = makeSelectSingle({
        data: {
          display_name: 'Jane',
          business_name: "Jane's Sparkle Party",
          email: 'jane@example.com',
          phone: null,
          social_handles: null,
        },
        error: null,
      })

      const supabase = {
        rpc: vi.fn().mockResolvedValue({ data: true, error: null }),
        from: vi.fn((table: string) => {
          if (table === 'site_settings') return siteSettingsChain.api
          if (table === 'reps') return repsChain.api
          throw new Error(`Unexpected table ${table}`)
        }),
      }

      const result = await updateSiteSettingsDashboard(supabase as never, 'rep-1', {
        customerSiteTemplate: 'some-other-template',
        appearancePreset,
      })

      expect(siteSettingsChain.spies.upsert).toHaveBeenCalledWith(
        {
          rep_id: 'rep-1',
          customer_site_template: 'amethyst',
          appearance_preset: appearancePreset,
        },
        { onConflict: 'rep_id' },
      )
      expect(result.customerSiteTemplate).toBe('amethyst')
      expect(result.appearancePreset).toBe(appearancePreset)
    },
  )
})


describe('Workspace signup discount save', () => {
  const rep = { display_name: 'Smoke Rep', business_name: 'Smoke only', email: 'smoke@example.test', social_handles: {} }

  it('saves the toggle, code, and sanitized message only for the authenticated rep, and clears an empty message', async () => {
    const site = makeUpsertSingle({ data: { banner_text: null, banner_visible: false }, error: null })
    const profile = makeSelectSingle({ data: rep, error: null })
    const supabase = { from: (table: string) => table === 'site_settings' ? site.api : profile.api }
    const saved = await updateSiteSettingsDashboard(supabase as never, 'rep-owner', { signupDiscountEnabled: true, signupDiscountCode: ' SMOKETEST ', signupDiscountMessage: ' Thanks\n for joining!\u0000 Use this. ', ...{ rep_id: 'rep-other' } })
    expect(site.spies.upsert).toHaveBeenLastCalledWith({ rep_id: 'rep-owner', signup_discount_enabled: true, signup_discount_code: 'SMOKETEST', signup_discount_message: 'Thanks for joining! Use this.' }, { onConflict: 'rep_id' })
    expect(saved).toMatchObject({ signupDiscountEnabled: true, signupDiscountCode: 'SMOKETEST', signupDiscountMessage: 'Thanks for joining! Use this.' })
    await updateSiteSettingsDashboard(supabase as never, 'rep-owner', { signupDiscountEnabled: false, signupDiscountMessage: ' \n ' })
    expect(site.spies.upsert).toHaveBeenLastCalledWith({ rep_id: 'rep-owner', signup_discount_enabled: false, signup_discount_message: null }, { onConflict: 'rep_id' })
  })

  it.each([
    { signupDiscountMessage: 'x'.repeat(141) },
    { signupDiscountMessage: '<b>Thanks</b>' },
    { signupDiscountCode: 'NOT VALID' },
    { signupDiscountEnabled: 'true' },
    { signupDiscountMessage: 123 },
  ])('rejects invalid signup discount input before a database write: %j', async input => {
    const supabase = { from: vi.fn() }
    await expect(updateSiteSettingsDashboard(supabase as never, 'rep-owner', input as never)).rejects.toMatchObject({ code: 'INVALID_INPUT' })
    expect(supabase.from).not.toHaveBeenCalled()
  })

  it('keeps ordinary settings available and omits discounts on a missing-column read', async () => {
    const select = vi.fn((columns: string) => ({ eq: () => ({ maybeSingle: async () => columns.includes('signup_discount_enabled')
      ? { data: null, error: { code: '42703', message: 'column signup_discount_enabled does not exist' } }
      : { data: { banner_text: 'Still available', banner_visible: true }, error: null } }) }))
    const profile = makeSelectSingle({ data: rep, error: null })
    const supabase = { from: (table: string) => table === 'site_settings' ? { select } : profile.api }
    const result = await getSiteSettingsDashboard(supabase as never, 'rep-owner')
    expect(result.bannerText).toBe('Still available')
    expect(result.signupDiscountEnabled).toBeUndefined()
    expect(result.signupDiscountMessage).toBeUndefined()
  })

  it('reports a missing-column save safely without claiming the discount was saved', async () => {
    const site = makeUpsertSingle({ data: null, error: { code: '42703', message: 'column signup_discount_enabled does not exist' } })
    await expect(updateSiteSettingsDashboard({ from: () => site.api } as never, 'rep-owner', { signupDiscountEnabled: true })).rejects.toMatchObject({ code: 'SITE_SETTINGS_UPDATE_FAILED' })
  })
})

it('tiktok status: queued, ready, replace and reopen lines; lookup failure keeps the save', async () => {
  const { attachTikTokSlotStatus } = await import('@/lib/services/site-settings')
  const { tiktokTestClient } = await import('../fixtures/tiktok-test-client')
  const admin = await import('@/lib/supabase/admin')
  const mock = tiktokTestClient({
    public_site_videos:[{source_provider:'tiktok',tiktok_video_id:'12345678',status:'live'}],
    tiktok_video_queue:[{source_provider:'tiktok',tiktok_video_id:'12345678',status:'pending'},{source_provider:'tiktok',tiktok_video_id:'87654321',status:'pending'}],
  },{tiktok_hosted_video_enabled:true,video_all_sources:false})
  const spy = vi.spyOn(admin,'createAdminClient').mockReturnValue(mock.client)
  try {
    const settings = {homepageMediaSlots:[{key:'showcase',videoUrl:'https://www.tiktok.com/embed/12345678',imageUrl:'',caption:''}]} as unknown as import('@/lib/services/types').SiteSettingsDashboardResult
    expect((await attachTikTokSlotStatus(mock.client,'rep',settings)).homepageMediaSlots?.[0].tiktokVideoStatus).toBe('live')
    const replaced = {...settings,homepageMediaSlots:settings.homepageMediaSlots!.map(slot => ({...slot,videoUrl:'https://www.tiktok.com/embed/87654321'}))}
    expect((await attachTikTokSlotStatus(mock.client,'rep',replaced)).homepageMediaSlots?.[0].tiktokVideoStatus).toBe('queued')
    const empty = {...settings,homepageMediaSlots:settings.homepageMediaSlots!.map(slot => ({...slot,videoUrl:''}))}
    expect((await attachTikTokSlotStatus(mock.client,'rep',empty)).homepageMediaSlots?.[0].tiktokVideoStatus).toBe(null)
    mock.api.from.mockImplementation(() => { throw new Error('lookup failed') })
    expect((await attachTikTokSlotStatus(mock.client,'rep',settings)).homepageMediaSlots?.[0].tiktokVideoStatus).toBe(null)
    resolveTikTokShortVideoUrlMock.mockRejectedValue(new TikTokShortLinkError())
    await expect(normalizePublicSiteMediaSlotsForSave([{key:'showcase',videoUrl:'https://vm.tiktok.com/ZMabcdef/'}])).rejects.toMatchObject({userMessage:expect.stringContaining('Open the TikTok and copy the full video link')})
  } finally { spy.mockRestore() }
})
