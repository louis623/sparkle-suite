import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'

// These suites exercise the Smoke runtime (test-only Stripe, 'Smoke only' badge).
process.env.SPARKLE_ENVIRONMENT = 'smoke'
process.env.NEXT_PUBLIC_SPARKLE_ENVIRONMENT = 'smoke'
import sharp from 'sharp'
import { CardQrTool } from '@/app/nic-nac/components/CardQrTool'
import {
  getInitialWorkspaceSection,
  getWorkspaceToolSections,
  resolveWorkspaceSectionForAccess,
  ToolsHub,
} from '@/app/nic-nac/components/DashboardPlaceholder'
import { GET as getCardQr } from '@/app/api/workspace/card-qr/route'
import {
  buildCardQrCheckoutParams,
  readPaidCardQrOrder,
  assertCardQrStripeTestKey,
} from '@/lib/workspace/card-qr/checkout'
import { DEFAULT_CARD_QR_DESIGN } from '@/lib/workspace/card-qr/design'
import {
  buildCardQrDestinationForRep,
  isReadyCardQrDestination,
  resolveCardQrRequestOrigin,
} from '@/lib/workspace/card-qr/destination'
import { resolveCardQrPalette } from '@/lib/workspace/card-qr/palette'
import {
  CARD_QR_PACKS,
  CARD_QR_TURNAROUND_COPY,
} from '@/lib/workspace/card-qr/pricing'
import {
  CARD_QR_FLYER_HEIGHT,
  CARD_QR_FLYER_WIDTH,
  buildCardQrPressStubLines,
  buildCardQrPressStubPdf,
  renderCardQrFlyerPng,
  renderCardQrPng,
} from '@/lib/workspace/card-qr/render'
import { ServiceError } from '@/lib/services/errors'

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('Cards & QR smoke locks', () => {
  it('keeps the tool off the live Tools list', () => {
    vi.stubEnv('NEXT_PUBLIC_SPARKLE_ENVIRONMENT', 'production')
    vi.stubEnv('SPARKLE_ENVIRONMENT', 'production')
    expect(getInitialWorkspaceSection('?section=card-qr')).toBe('more')
    expect(resolveWorkspaceSectionForAccess('card-qr', true)).toBe('more')
  })

  it('opens the tool on Smoke', () => {
    vi.stubEnv('NEXT_PUBLIC_SPARKLE_ENVIRONMENT', 'smoke')
    expect(getInitialWorkspaceSection('?section=card-qr')).toBe('card-qr')
    expect(resolveWorkspaceSectionForAccess('card-qr', true)).toBe('card-qr')
  })

  it('reads the public Smoke marker in a form Next can inline', () => {
    const source = readFileSync(
      resolve('lib/workspace/card-qr/access.ts'),
      'utf8',
    )
    const start = source.indexOf('export function isCardQrToolEnabled')
    const body = source.slice(start, source.indexOf('export function', start + 1))
    expect(body).toContain(
      "return process.env.NEXT_PUBLIC_SPARKLE_ENVIRONMENT === 'smoke'",
    )
    expect(body).not.toMatch(/function isCardQrToolEnabled\s*\([^)]+\)/)
    expect(body).not.toMatch(/[^.]env\.NEXT_PUBLIC_SPARKLE_ENVIRONMENT/)
    expect(source).toContain('isSuiteSmokeEnvironment(env)')
  })

  it('keeps Cards & QR on the tools list and drops the Business Cards placeholder', () => {
    vi.stubEnv('NEXT_PUBLIC_SPARKLE_ENVIRONMENT', 'smoke')
    const tools = getWorkspaceToolSections({
      includeRecipes: true,
      includeCardQr: true,
    })
    const labels = tools.map((section) => section.label)
    expect(labels[labels.indexOf('Business Calculator') + 1]).toBe('Cards & QR')
    const html = renderToStaticMarkup(
      createElement(ToolsHub, {
        tools,
        activeKey: 'card-qr',
        onSelect: () => undefined,
      }),
    )
    expect(html).toContain('Cards &amp; QR')
    expect(html).not.toContain('Build your site QR')
    expect(html).toContain('aria-current="page"')
    expect(html).toContain('Business Calculator')
    expect(html).toContain('Coming Soon')
    expect(html).not.toContain('Business Cards')
    expect(html).not.toContain('Business Tools')
  })

  it('resolves the QR origin from the request host without Stripe secrets', () => {
    const contextSource = readFileSync(
      resolve('lib/workspace/card-qr/context.ts'),
      'utf8',
    )
    expect(contextSource).not.toContain('getAppUrl')
    expect(contextSource).not.toContain('getStripeConfig')
    expect(contextSource).not.toContain('resolveCheckoutReturnOrigin')
    expect(
      resolveCardQrRequestOrigin(
        new Request('https://sparkle-suite-smoke.vercel.app/api/workspace/card-qr/qr'),
        {} as NodeJS.ProcessEnv,
      ),
    ).toBe('https://sparkle-suite-smoke.vercel.app')
    expect(
      resolveCardQrRequestOrigin(
        new Request('http://169.254.1.1/api/workspace/card-qr/qr'),
        { NEXT_PUBLIC_APP_URL: 'https://sparkle-suite-smoke.vercel.app' } as NodeJS.ProcessEnv,
      ),
    ).toBe('https://sparkle-suite-smoke.vercel.app')
  })

  it('returns 404 outside Smoke', async () => {
    vi.stubEnv('NEXT_PUBLIC_SPARKLE_ENVIRONMENT', 'production')
    vi.stubEnv('SPARKLE_ENVIRONMENT', 'production')
    const response = await getCardQr(new Request('https://www.yoursparklesuite.com/api/workspace/card-qr'))
    expect(response.status).toBe(404)
    await expect(response.json()).resolves.toMatchObject({ code: 'CARD_QR_SMOKE_ONLY' })
  })

  it('locks the all-in card prices and turnaround', () => {
    expect(CARD_QR_PACKS[500]).toMatchObject({ amountCents: 10_000, priceLabel: '$100' })
    expect(CARD_QR_PACKS[1000]).toMatchObject({ amountCents: 12_000, priceLabel: '$120' })
    expect(CARD_QR_TURNAROUND_COPY).toContain('2 weeks')
    expect(CARD_QR_TURNAROUND_COPY).toContain('14 business days')
  })

  it('builds a payment checkout for the selected pack and refuses live Stripe', () => {
    const params = buildCardQrCheckoutParams({
      repId: 'rep-1',
      email: 'louis@neonrabbit.net',
      quantity: 1000,
      destinationUrl: 'https://sparkle-suite-smoke.vercel.app/fizzfest',
      origin: 'https://sparkle-suite-smoke.vercel.app',
      design: DEFAULT_CARD_QR_DESIGN,
    })
    expect(params.mode).toBe('payment')
    expect(params.line_items[0]?.price_data.unit_amount).toBe(12_000)
    expect(params.success_url).toContain('section=card-qr')
    expect(() => assertCardQrStripeTestKey('sk_live_secret')).toThrow(ServiceError)
    expect(() => assertCardQrStripeTestKey(undefined)).toThrow(ServiceError)
    expect(() => assertCardQrStripeTestKey('sk_test_smoke')).not.toThrow()
  })

  it('accepts only a paid test-mode session at the locked amount', () => {
    const order = readPaidCardQrOrder(
      {
        id: 'cs_test_123',
        mode: 'payment',
        livemode: false,
        payment_status: 'paid',
        amount_total: 10_000,
        currency: 'usd',
        client_reference_id: 'rep-1',
        payment_intent: 'pi_test_123',
        metadata: {
          sparkle_product: 'workspace_business_cards',
          environment: 'smoke',
          rep_id: 'rep-1',
          quantity: '500',
          amount_cents: '10000',
          destination_url: 'https://sparkle-suite-smoke.vercel.app/fizzfest',
          template_id: 'match-site',
        },
      },
      'rep-1',
    )
    expect(order.quantity).toBe(500)
    expect(() =>
      readPaidCardQrOrder(
        {
          id: 'cs_live',
          mode: 'payment',
          livemode: true,
          payment_status: 'paid',
          amount_total: 10_000,
          currency: 'usd',
          client_reference_id: 'rep-1',
          metadata: {
            sparkle_product: 'workspace_business_cards',
            environment: 'smoke',
            rep_id: 'rep-1',
            quantity: '500',
          },
        },
        'rep-1',
      ),
    ).toThrow(ServiceError)
  })

  it('uses the current site address and follows a theme change', () => {
    const destination = buildCardQrDestinationForRep(
      { publicSiteSlug: 'fizzfest', repId: 'rep-1' },
      'https://sparkle-suite-smoke.vercel.app',
    )
    expect(destination).toBe('https://sparkle-suite-smoke.vercel.app/fizzfest')
    expect(
      buildCardQrDestinationForRep(
        { customDomain: 'dudesfizzfest.com', publicSiteSlug: 'fizzfest', repId: 'rep-1' },
        'https://sparkle-suite-smoke.vercel.app',
      ),
    ).toBe('https://dudesfizzfest.com')
    expect(isReadyCardQrDestination('https://www.yoursparklesuite.com/amethyst/Homepage.html')).toBe(false)

    const morganite = resolveCardQrPalette({
      templateId: 'match-site',
      appearancePreset: 'sparkle_suite_morganite',
    })
    const diamond = resolveCardQrPalette({
      templateId: 'match-site',
      appearancePreset: 'black_diamond',
    })
    expect(morganite.background).not.toBe(diamond.background)
    expect(morganite.qrDark).toBe('#5b1e3b')
    expect(morganite.qrLight).toBe('#FFFFFF')
    expect(diamond.qrDark).toBe('#1a1408')
    expect(diamond.qrLight).toBe('#FFFFFF')
    expect(
      resolveCardQrPalette({
        templateId: 'halloween',
        appearancePreset: 'sparkle_suite_morganite',
      }).name,
    ).toBe('Sparkle Suite/Morganite')
    expect(
      resolveCardQrPalette({
        templateId: 'classic-ivory',
        appearancePreset: 'halloween_pumpkin_cat',
      }).background,
    ).toBe(
      resolveCardQrPalette({
        templateId: 'match-site',
        appearancePreset: 'halloween_pumpkin_cat',
      }).background,
    )
  })

  it('renders a portrait flyer and a labeled press stub', async () => {
    const palette = resolveCardQrPalette({
      templateId: 'match-site',
      appearancePreset: 'sparkle_suite_morganite',
    })
    const qr = await renderCardQrPng('https://sparkle-suite-smoke.vercel.app/fizzfest', palette)
    expect(qr.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a')
    const flyer = await renderCardQrFlyerPng({
      palette,
      showTitle: "Dude's Fizzfest",
      tagline: 'Come for the fizz. Stay for the sparkle.',
      firstName: 'Louis',
      website: null,
      appearancePreset: 'sparkle_suite_morganite',
      destinationUrl: 'https://sparkle-suite-smoke.vercel.app/fizzfest',
      showQr: true,
    })
    const meta = await sharp(flyer).metadata()
    expect(meta.width).toBe(CARD_QR_FLYER_WIDTH)
    expect(meta.height).toBe(CARD_QR_FLYER_HEIGHT)
    expect(meta.format).toBe('png')

    const pdf = buildCardQrPressStubPdf(
      buildCardQrPressStubLines({
        destinationUrl: 'https://sparkle-suite-smoke.vercel.app/fizzfest',
        templateName: palette.name,
      }),
    ).toString('utf8')
    expect(pdf.startsWith('%PDF-1.4')).toBe(true)
    expect(pdf).toContain('not a press-ready CMYK file')
    expect(pdf).toContain('3.5')
    expect(pdf).toContain('14pt C1S')
  })

  it('shows the three Smoke sections and the locked prices', () => {
    const html = renderToStaticMarkup(
      createElement(CardQrTool, {
        siteHref: 'https://sparkle-suite-smoke.vercel.app/fizzfest',
        displayName: 'Louis',
        businessName: "Dude's Fizzfest",
        email: 'louis@neonrabbit.net',
        appearancePreset: 'sparkle_suite_morganite',
        socialHandles: { tiktok: '@fizzfest' },
      }),
    )
    expect(html).toContain('>QR code<')
    expect(html).not.toContain('QR code builder')
    expect(html).toContain('A short link to your customer site, colored for your theme. The flyer and cards use this same code.')
    // 2026-10-11 (Louis): center marks show the real artwork, labeled for screen readers and tooltips.
    for (const label of ['None', 'Diamond', 'Unicorn', 'Shaded diamond', 'Shaded unicorn', 'Heart', 'Smiley', 'Ring', 'Crown', 'Butterfly']) {
      expect(html).toContain(`aria-label="${label}" title="${label}"`)
    }
    expect(html).not.toContain('"Sparkle"')
    expect(html).toMatch(/aria-checked="true" aria-label="None"/)
    expect((html.match(/class="[^"]*markSvg/g) ?? []).length).toBe(33)
    for (const group of ['Everyday', 'Beach and Western', 'Halloween', 'Christmas']) expect(html).toContain(`>${group}</p>`)
    for (const step of ['Enter your text-to-link phone number', 'Pick your theme', 'QR code', 'QR flyer', 'Business cards']) expect(html).toContain(step)
    expect(html.indexOf('card-qr-text')).toBeLessThan(html.indexOf('card-qr-code'))
    expect((html.match(/Add text-to-link number/g) ?? []).length).toBe(2)
    expect(html).toContain('https://sparkle-suite-smoke.vercel.app/fizzfest')
    expect(html).toContain('Download QR')
    expect(html).toContain('Copy QR')
    const toolSource = readFileSync(
      resolve('app/nic-nac/components/CardQrTool.tsx'),
      'utf8',
    )
    expect(toolSource).toContain('new ClipboardItem')
    expect(toolSource).toContain("credentials: 'same-origin'")
    expect(toolSource).toContain('URL.createObjectURL')
    expect(html).not.toContain('Save to profile')
    expect(html).not.toContain('Copy site address')
    expect(html).not.toContain('Match my site')
    expect(html).not.toContain('Classic ivory')
    // 'Halloween' is now only an icon group label, never a flyer template choice.
    expect(html).not.toMatch(/<button[^>]*>Halloween</)
    expect(html).toContain('>PNG<')
    expect(html).toContain('>JPG<')
    expect(html).toMatch(/aria-checked="true"[^>]*>JPG</)
    expect(html).toMatch(/aria-checked="false"[^>]*>PNG</)
    expect(html).toContain('Making your flyer…')
    expect(html).toContain('Download JPG')
    expect(toolSource).toContain('CARD_QR_FLYER_BEING_BUILT_MESSAGE')
    expect(html).toContain('The preview is the file you download.')
    expect(html).not.toContain('Download portrait PNG')
    expect(toolSource).toContain('flyerDownloadBytes')
    expect(toolSource).toContain('flyerPreviewCacheKey')
    expect(toolSource).not.toContain('design, appearancePreset')
    expect(toolSource).not.toContain('quantity, design, appearancePreset')
    // 2026-10-09: the card preview is the server print file; back-of-card toggles are Louis-approved.
    expect(html).not.toContain('TikTok @fizzfest')
    expect(html).not.toContain('Save to profile')
    expect(html).not.toContain('Copy site address')
    expect(html).not.toContain('Site address copied')
    expect(html).toContain('Back of card')
    expect(html).not.toContain('>Text-to-link<')
    for (const label of ['>Name<', '>Email<', '>Website<', '>Social handle<', '>Discount code line<']) {
      expect(html).toContain(label)
    }
    expect(html).toContain('Your text-to-link number')
    expect(html).toContain('Making your card…')
    expect(html).toContain('Download print PDF')
    expect(toolSource).toContain('/api/workspace/card-qr/card')
    // The text-to-link number is never copied from the account phone. The only phone the tool
    // reads is the optional phone the rep types into her own shipping address (Oct 11).
    expect(toolSource.replace(/shipAddress!?\.phone/g, '')).not.toMatch(/\.phone\b|phone:/)
    expect(toolSource).not.toMatch(/setTextLinkDraft\([^)]*phone/i)
    expect(html).toContain('Shipping address')
    expect(html).toContain('Approve your proof')
    expect(html).toContain('I scanned the QR code with my phone and it opened my site.')
    expect(html).toMatch(/To order, save your shipping address, confirm your card details and confirm you scanned the QR\./)
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>Checkout/)
    expect(html).toContain('QR flyer')
    expect(html).toContain('Business cards')
    expect(html).toContain('https://sparkle-suite-smoke.vercel.app/fizzfest')
    expect(html).toContain('1080×1920')
    expect(html).toContain('No Stripe charge')
    expect(html).toContain('$100')
    expect(html).toContain('$120')
    expect(html).toContain('UPS Ground')
    expect(html).toContain('14 business days')
    expect(html).toContain('Smoke only')
  })
})
