import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { afterEach, describe, expect, it, vi } from 'vitest'
import sharp from 'sharp'
import { POST as checkout } from '@/app/api/workspace/card-qr/checkout/route'
import { buildPostcardCheckoutParams, assertPaidPostcardSession } from '@/lib/workspace/card-qr/postcard-checkout'
import { DEFAULT_CARD_QR_DESIGN } from '@/lib/workspace/card-qr/design'
import { assertFlyerQrDecodes } from '@/lib/workspace/card-qr/flyer-decode'
import { fetchRoseQuartzFonts } from '@/lib/workspace/card-qr/postcard-fonts'
import { createPendingCardQrOrder } from '@/lib/workspace/card-qr/proof-snapshot'
import { snapshotPostcardOptions } from '@/lib/workspace/card-qr/postcard-profile'
import { buildPostcardPrintPdf, renderPostcardBack, renderPostcardFront } from '@/lib/workspace/card-qr/postcard-render'
import { getPostcardTheme } from '@/lib/workspace/card-qr/postcard-themes'
import { requireCardQrShortUrl } from '@/lib/workspace/card-qr/short-link'
import { ServiceError } from '@/lib/services/errors'
import manifest from '@/lib/workspace/card-qr/postcard-theme-fit-manifest.json'

const { insert, readAddress, loadContext } = vi.hoisted(() => ({
  insert: vi.fn(), readAddress: vi.fn(), loadContext: vi.fn(),
}))
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => ({ from: () => ({ insert }) }) }))
vi.mock('@/lib/workspace/card-qr/ship-address-store', () => ({
  readCardQrShipAddress: readAddress,
}))
vi.mock('@/lib/workspace/card-qr/context', async (original) => ({
  ...(await original<typeof import('@/lib/workspace/card-qr/context')>()),
  loadCardQrContext: loadContext,
}))

const REP = '00000000-0000-0000-0000-000000000001'
const OTHER = '00000000-0000-0000-0000-000000000002'
const AUTH = '00000000-0000-0000-0000-000000000003'
const ORIGIN = 'https://sparkle-suite-smoke.vercel.app'
const approval = { detailsConfirmed: true, qrScanned: true, detailsConfirmedAt: null, qrScannedAt: null }
const address = { name: 'Test Rep', street1: '123 Test Way', street2: '', city: 'Austin', state: 'TX', zip: '78701', phone: '' }
const options = { thankYouFront: true, showProfilePhoto: true }
const settings = { profilePhotoUrl: 'https://example.test/portrait.jpg', profilePhotoFraming: { focusY: 25, zoom: 1.14, rotation: 5 } }
const renderInput = {
  showTitle: "Dude's Fizz Fest", firstName: 'Louis', thankYou: false,
}

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

describe('postcard orders', () => {
  it('uses its own pack amounts, metadata, and paid amount validation', () => {
    for (const [quantity, cents] of [[500, 15000], [1000, 23000]] as const) {
      const params = buildPostcardCheckoutParams({
        repId: REP, email: 'rep@example.test', quantity, origin: ORIGIN, orderId: OTHER, orderNumber: 'SS-POST-000100',
      })
      expect(params.line_items[0].price_data.unit_amount).toBe(cents)
      expect(params.metadata).toMatchObject({ sparkle_product: 'workspace_postcards', amount_cents: String(cents), order_id: OTHER, order_number: 'SS-POST-000100' })
      expect(params.payment_intent_data.metadata.sparkle_product).toBe('workspace_postcards')
      const session = { ...params, livemode: false, payment_status: 'paid', amount_total: cents, currency: 'usd' }
      expect(() => assertPaidPostcardSession(session, REP)).not.toThrow()
      expect(() => assertPaidPostcardSession({ ...session, amount_total: quantity === 500 ? 10000 : 12000 }, REP)).toThrow(ServiceError)
    }
  })

  it('snapshots Thank You and the exact saved portrait framing on the pending postcard row', async () => {
    const snapshot = snapshotPostcardOptions(options, settings)
    expect(snapshot).toEqual({
      ...options,
      profilePhotoUrl: settings.profilePhotoUrl,
      profilePhotoFraming: { focusX: 50, ...settings.profilePhotoFraming },
    })
    expect(snapshotPostcardOptions(options, {})).toEqual({
      thankYouFront: true, showProfilePhoto: false, profilePhotoUrl: null, profilePhotoFraming: null,
    })
    expect(snapshotPostcardOptions({ ...options, showProfilePhoto: false }, settings)).toEqual({
      thankYouFront: true, showProfilePhoto: false, profilePhotoUrl: null, profilePhotoFraming: null,
    })
    insert.mockReturnValue({ select: () => ({ single: async () => ({ data: { id: OTHER, order_number: 'SS-POST-000100' } }) }) })
    const order = await createPendingCardQrOrder({
      repId: REP, quantity: 1000, destinationUrl: ORIGIN, design: DEFAULT_CARD_QR_DESIGN,
      designTheme: 'amethyst', address, approval, approvedAt: '2026-12-01T00:00:00.000Z',
      proof: { paths: { pdf: 'postcards/proof.pdf', front: 'postcards/front.png', back: 'postcards/back.png' }, sha256: 'test-digest' },
      postcardOptions: snapshot,
    })
    expect(order.orderNumber).toBe('SS-POST-000100')
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({
      product_type: 'postcards', postcard_options: snapshot, order_number: null, amount_cents: 23000,
      status: 'pending', design_snapshot: DEFAULT_CARD_QR_DESIGN,
    }))
  })

  it('refuses disabled checkout, missing approvals, missing saved address, and a missing proof digest', async () => {
    loadContext.mockResolvedValue({ repId: REP, supabase: {}, settings: { appearancePreset: 'amethyst' } })
    vi.stubEnv('STRIPE_SECRET_KEY', 'sk_test_placeholder')
    const request = (overrides: Record<string, unknown> = {}) => checkout(new Request('http://localhost/api/workspace/card-qr/checkout', {
      method: 'POST',
      body: JSON.stringify({ productType: 'postcards', quantity: 500, approval, ...overrides }),
    })).then(async response => ({ status: response.status, body: await response.json() }))
    vi.stubEnv('CARD_QR_POSTCARDS', 'false')
    expect(await request()).toMatchObject({ status: 404, body: { code: 'POSTCARDS_DISABLED' } })
    vi.stubEnv('CARD_QR_POSTCARDS', 'true')
    expect(await request({ approval: { ...approval, qrScanned: false } })).toMatchObject({ status: 409, body: { code: 'CARD_QR_PROOF_NOT_APPROVED' } })
    readAddress.mockResolvedValueOnce({ address: null }).mockResolvedValueOnce({ address })
    expect(await request()).toMatchObject({ status: 409, body: { code: 'CARD_QR_ADDRESS_REQUIRED' } })
    expect(await request()).toMatchObject({ status: 409, body: { code: 'POSTCARD_PROOF_CHANGED' } })
    expect(insert).not.toHaveBeenCalled()
  })

  it('returns a safe JSON 500 for an unexpected checkout error', async () => {
    using log = vi.spyOn(console, 'error').mockImplementation(() => {})
    loadContext.mockRejectedValueOnce(new TypeError('Unexpected context failure'))
    const res = await checkout(new Request(`${ORIGIN}/api/workspace/card-qr/checkout`, {
      method: 'POST',
      body: JSON.stringify({ productType: 'postcards', quantity: 500, approval }),
    }))
    expect(res.status).toBe(500)
    expect(await res.json()).toEqual({
      code: 'CARD_QR_UNEXPECTED',
      error: 'Something went wrong. Nothing was charged.',
    })
    expect(log.mock.calls).toEqual([['Card & QR unexpected error', {
      name: 'TypeError',
      message: 'Unexpected context failure',
    }]])
  })
})

describe('postcard proofs', () => {
  it('renders a scannable back, a Thank You alternate, and a two-page 300 dpi CMYK PDF with physical boxes', async () => {
    const theme = getPostcardTheme('amethyst')!
    const qrUrl = requireCardQrShortUrl(ORIGIN, REP)
    expect(qrUrl).toMatch(/^https:\/\/sparkle-suite-smoke\.vercel\.app\/q\/[A-Za-z0-9]{6}\?src=qr$/)
    const portrait = await sharp({ create: { width: 242, height: 242, channels: 4, background: '#c47272' } }).png().toBuffer()
    const warnings: string[] = []
    const crowdedBack = {
      theme, qrUrl, portrait, name: 'Test Rep', email: 'rep@example.test',
      website: `${'w'.repeat(63)}.${'w'.repeat(63)}.${'w'.repeat(63)}.example.test`,
      social: { handle: '@rep', platform: 'facebook' },
      design: {
        ...DEFAULT_CARD_QR_DESIGN,
        qrIcon: 'cowgirl-boot' as const,
        textLinkNumber: '(555) 201-4410',
        fields: { ...DEFAULT_CARD_QR_DESIGN.fields, textLink: true, discount: true },
      },
    }
    const [front, thanks, back] = await Promise.all([
      renderPostcardFront({ theme, ...renderInput }),
      renderPostcardFront({ theme, ...renderInput, thankYou: true }),
      renderPostcardBack(crowdedBack, warning => { warnings.push(warning) }),
    ])
    expect(warnings).toEqual([
      'Your Facebook VIP line was left off so everything fits.',
      'Your website line was left off so everything fits.',
    ])
    const withoutOmittedLines = await renderPostcardBack({
      ...crowdedBack,
      design: { ...crowdedBack.design, fields: { ...crowdedBack.design.fields, social: false, website: false } },
    })
    expect(back.equals(withoutOmittedLines)).toBe(true)
    expect(thanks.equals(front)).toBe(false)
    for (const png of [front, thanks, back]) {
      expect(await sharp(png).metadata()).toMatchObject({ width: 1875, height: 1275, density: 300 })
    }
    await expect(assertFlyerQrDecodes(back, qrUrl)).resolves.toBeUndefined()
    const pdf = (await buildPostcardPrintPdf(thanks, back)).toString('latin1')
    expect(pdf).toContain('/Count 2')
    expect(pdf.match(/\/DeviceCMYK/g)).toHaveLength(2)
    expect(pdf).toContain('/MediaBox [0 0 486.000 342.000]')
    expect(pdf).toContain('/TrimBox [27.000 27.000 459.000 315.000]')
    expect(pdf).toContain('/BleedBox [18.000 18.000 468.000 324.000]')
  }, 30_000)

  it('renders every approved front recipe and loads Rose Quartz through the official Fontshare hosts', async () => {
    const font = readFileSync('lib/workspace/card-qr/fonts/dm-sans/bold/DMSans-Bold.ttf')
    const requests: string[] = []
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      requests.push(url)
      if (url.startsWith('https://api.fontshare.com/')) {
        return new Response(`
          @font-face { font-family: 'Sharpie'; src: url('//cdn.fontshare.com/wf/sharpie.ttf') format('truetype'); font-weight: 700; }
          @font-face { font-family: 'Ranade'; src: url('//cdn.fontshare.com/wf/ranade.ttf') format('truetype'); font-weight: 500; }
        `)
      }
      return new Response(new Uint8Array(font))
    }))
    expect(manifest.themes).toHaveLength(27)
    for (const { id } of manifest.themes) {
      const theme = getPostcardTheme(id)!
      const result = await renderPostcardFront({ theme, ...renderInput })
      expect(await sharp(result).metadata(), id).toMatchObject({ width: 1875, height: 1275 })
    }
    expect(requests[0]).toMatch(/^https:\/\/api\.fontshare\.com\/.*sharpie.*ranade/)
    expect(requests).toContain('https://cdn.fontshare.com/wf/sharpie.ttf')
    expect(requests).toContain('https://cdn.fontshare.com/wf/ranade.ttf')
    await expect(fetchRoseQuartzFonts(async () => new Response('', { status: 503 })))
      .rejects.toMatchObject({ code: 'POSTCARD_FONTS_UNAVAILABLE' })
  }, 60_000)
})

it('applies all five postcard migrations to fake rows and preserves card numbering, fixed prices, and rep isolation', async () => {
  const db = new PGlite()
  try {
    await db.exec(`
      CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
      CREATE SCHEMA auth;
      GRANT USAGE ON SCHEMA auth TO authenticated;
      CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT '${AUTH}'::uuid $$;
      CREATE TABLE public.reps (id uuid PRIMARY KEY, auth_user_id uuid);
      GRANT SELECT ON public.reps TO authenticated;
      INSERT INTO public.reps VALUES ('${REP}', '${AUTH}'), ('${OTHER}', NULL);
    `)
    const migration = (name: string) => db.exec(readFileSync(`supabase/migrations/${name}.sql`, 'utf8'))
    await migration('20261005190000_ss_smoke_card_qr_profiles')
    await migration('20261012000000_ss_smoke_card_qr_order_backend')
    await db.exec(`INSERT INTO public.rep_card_print_orders (rep_id, quantity, amount_cents, destination_url)
      VALUES ('${REP}', 500, 10000, 'https://example.test');`)
    for (const name of [
      '20261201150000_ss_postcard_order_product', '20261201150100_ss_postcard_order_options',
      '20261201150200_ss_postcard_order_number', '20261201150300_ss_postcard_ledger_product',
      '20261201150400_ss_postcard_profiles',
    ]) await migration(name)
    await db.exec(`
      SET ROLE service_role;
      INSERT INTO public.rep_card_print_orders (rep_id, quantity, amount_cents, destination_url, product_type, order_number, postcard_options)
      VALUES ('${REP}', 500, 15000, 'https://example.test', 'postcards', NULL, '{"thankYouFront":true}');
      INSERT INTO public.rep_card_print_orders (rep_id, quantity, amount_cents, destination_url)
      VALUES ('${REP}', 1000, 12000, 'https://example.test');
    `)
    await expect(db.exec(`INSERT INTO public.rep_card_print_orders (rep_id, quantity, amount_cents, destination_url)
      VALUES ('${REP}', 500, 15000, 'https://example.test')`)).rejects.toMatchObject({ code: '23514' })
    const rows = await db.query('SELECT product_type, order_number, postcard_options FROM public.rep_card_print_orders ORDER BY order_number')
    expect(rows.rows).toEqual([
      { product_type: 'business_cards', order_number: 'SS-CARD-000100', postcard_options: null },
      { product_type: 'business_cards', order_number: 'SS-CARD-000101', postcard_options: null },
      { product_type: 'postcards', order_number: 'SS-POST-000100', postcard_options: { thankYouFront: true } },
    ])
    await db.exec(`RESET ROLE; INSERT INTO public.rep_postcard_profiles (rep_id) VALUES ('${OTHER}'); SET ROLE authenticated;
      INSERT INTO public.rep_postcard_profiles (rep_id) VALUES ('${REP}');`)
    await expect(db.exec(`UPDATE public.rep_postcard_profiles SET rep_id = '${OTHER}' WHERE rep_id = '${REP}'`))
      .rejects.toMatchObject({ code: '42501' })
    expect((await db.query('SELECT rep_id, thank_you_front, show_profile_photo FROM public.rep_postcard_profiles')).rows)
      .toEqual([{ rep_id: REP, thank_you_front: false, show_profile_photo: true }])
  } finally {
    await db.close()
  }
}, 15_000)


it('fits the approved holiday and VIP headlines on postcards', async () => {
  for (const [id, frontMessage] of [['christmas_jewelry_workshop', 'Merry Christmas'], ['sparkle_suite_morganite', 'VIP']]) {
    const theme = getPostcardTheme(id)
    expect(theme).toBeTruthy()
    const front = await renderPostcardFront({ theme: theme!, ...renderInput, frontMessage })
    expect(await sharp(front).metadata()).toMatchObject({ width: 1875, height: 1275 })
  }
})
