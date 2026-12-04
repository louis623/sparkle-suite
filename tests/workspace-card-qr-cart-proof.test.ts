import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { POST as addToCart } from '@/app/api/workspace/card-qr/cart/route'
import { POST as previewCard } from '@/app/api/workspace/card-qr/card/route'
import { POST as previewPostcard } from '@/app/api/workspace/card-qr/postcard/route'
import { DEFAULT_CARD_QR_DESIGN } from '@/lib/workspace/card-qr/design'

const { insert, store } = vi.hoisted(() => ({ insert: vi.fn(), store: vi.fn() }))

vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => ({ from: () => ({ insert }) }) }))
vi.mock('@/lib/workspace/card-qr/proof-snapshot', async original => ({
  ...(await original<typeof import('@/lib/workspace/card-qr/proof-snapshot')>()),
  storeCardQrProofFiles: store,
}))
vi.mock('@/lib/workspace/card-qr/context', async original => ({
  ...(await original<typeof import('@/lib/workspace/card-qr/context')>()),
  loadCardQrContext: async () => ({
    repId: '00000000-0000-0000-0000-000000000001',
    rep: { public_site_slug: 'calendar_2' },
    origin: 'https://example.test',
    destinationUrl: 'https://example.test/calendar_2',
    customDomain: null,
    settings: { appearancePreset: 'amethyst', displayName: 'Test Rep', businessName: 'Calendar Fizz', email: 'rep@example.test' },
  }),
}))

const design = DEFAULT_CARD_QR_DESIGN
const theme = 'site'
const approval = { detailsConfirmed: true, qrScanned: true }
const baseOptions = { thankYouFront: false, showProfilePhoto: false }
const customOptions = { ...baseOptions, frontMessage: 'custom', frontMessageCustom: 'Be Dazzled' }

function request(path: string, body: object) {
  return new Request(`https://example.test/api/workspace/card-qr/${path}`, {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

async function proofFor(path: 'postcard' | 'card', body: object) {
  const handler = path === 'postcard' ? previewPostcard : previewCard
  const header = path === 'postcard' ? 'X-Postcard-Proof' : 'X-Card-Qr-Proof'
  const digestFor = async (output: 'front' | 'back') => {
    const response = await handler(request(path, { ...body, output, preview: true }))
    expect(response.status).toBe(200)
    const digest = response.headers.get(header)
    expect(digest).toMatch(/^[a-f0-9]{64}$/)
    return digest
  }
  const [front, back] = await Promise.all([digestFor('front'), digestFor('back')])
  return { front, back }
}

beforeEach(() => {
  vi.stubEnv('CARD_QR_POSTCARDS', 'true')
  store.mockResolvedValue({ paths: { front: 'front.png', back: 'back.png', pdf: 'proof.pdf' }, sha256: 'fixture' })
  insert.mockImplementation((row: { product_type: string }) => ({
    select: () => ({
      single: async () => ({
        data: { ...row, id: 'fixture-item', amount_cents: row.product_type === 'postcards' ? 15_000 : 10_000 },
      }),
    }),
  }))
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.clearAllMocks()
})

it.each([['without a message', baseOptions], ['with Be Dazzled', customOptions]])(
  'adds an approved postcard %s',
  async (_label, options) => {
    const postcardProof = await proofFor('postcard', { design, theme, options })
    const response = await addToCart(request('cart', {
      design, theme, productType: 'postcards', quantity: 500, approval, postcardProof, postcardOptions: options,
    }))
    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({ item: { product: 'postcards', quantity: 500 } })
    expect(store).toHaveBeenCalledOnce()
  },
  15_000,
)

it('rejects a postcard when the front message changes after approval', async () => {
  const postcardProof = await proofFor('postcard', { design, theme, options: customOptions })
  const response = await addToCart(request('cart', {
    design, theme, productType: 'postcards', quantity: 500, approval, postcardProof,
    postcardOptions: { ...customOptions, frontMessageCustom: 'Extra Sparkle' },
  }))
  expect(response.status).toBe(409)
  expect(await response.json()).toMatchObject({ code: 'PRINT_CART_PROOF_CHANGED' })
  expect(store).not.toHaveBeenCalled()
  expect(insert).not.toHaveBeenCalled()
}, 15_000)

it('adds an approved business-card pack with the same design', async () => {
  const cardDesign = { ...design, frontMessage: 'custom', frontMessageCustom: 'Be Dazzled' }
  const cardProof = await proofFor('card', { design: cardDesign, theme })
  const response = await addToCart(request('cart', {
    design: cardDesign, theme, productType: 'business_cards', quantity: 500, approval, cardProof,
  }))
  expect(response.status).toBe(200)
  expect(await response.json()).toMatchObject({ item: { product: 'business_cards', quantity: 500 } })
}, 15_000)

it('stores the approved VIP card front and rejects a changed front message', async () => {
  const cardDesign = { ...design, frontMessage: 'vip' }
  const cardProof = await proofFor('card', { design: cardDesign, theme })
  const preview = await previewCard(request('card', { design: cardDesign, theme, output: 'front', preview: true }))
  expect(preview.status).toBe(200)
  const previewPng = Buffer.from(await preview.arrayBuffer())
  const body = { design: cardDesign, theme, productType: 'business_cards', quantity: 500, approval, cardProof }

  const approved = await addToCart(request('cart', body))
  expect(approved.status).toBe(200)
  expect(store).toHaveBeenCalledOnce()
  const stored = store.mock.calls[0][1]
  expect(Buffer.isBuffer(stored.front) && stored.front.equals(previewPng)).toBe(true)
  expect(stored.pdf.subarray(0, 4).toString()).toBe('%PDF')

  const changed = await addToCart(request('cart', { ...body, design: { ...cardDesign, frontMessage: 'none' } }))
  expect(changed.status).toBe(409)
  expect(await changed.json()).toMatchObject({ code: 'PRINT_CART_PROOF_CHANGED' })
  expect(store).toHaveBeenCalledOnce()
  expect(insert).toHaveBeenCalledOnce()
}, 15_000)
