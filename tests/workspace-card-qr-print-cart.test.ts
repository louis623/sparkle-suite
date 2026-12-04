import { describe, expect, it } from 'vitest'
import { DEFAULT_CARD_QR_DESIGN } from '@/lib/workspace/card-qr/design'
import { printOrderStripeLines } from '@/lib/workspace/card-qr/print-order'

const pack = {
  quantity: 500,
  product_type: 'business_cards',
  design_theme: 'site',
  design_snapshot: DEFAULT_CARD_QR_DESIGN,
  postcard_options: null,
  order_number: 'SS-CARD-000001',
  amount_cents: 10_000,
} as const

describe('Stripe cart line grouping', () => {
  it('combines matching packs while preserving the locked pack price', () => {
    const lines = printOrderStripeLines([pack, { ...pack, order_number: 'SS-CARD-000002' }, {
      ...pack, order_number: 'SS-CARD-000003', design_snapshot: { ...pack.design_snapshot, frontMessage: 'vip' },
    }])
    expect(lines.map(line => [line.quantity, line.price_data?.unit_amount])).toEqual([[2, 10_000], [1, 10_000]])
  })

  it('enforces the 100-line backstop after grouping', () => {
    const differentlyNamed = Array.from({ length: 101 }, (_, i) => ({
      ...pack, design_snapshot: { ...pack.design_snapshot, frontMessage: 'custom' as const, frontMessageCustom: String(i) },
    }))
    expect(printOrderStripeLines([...differentlyNamed.slice(0, 100), pack, pack].slice(0, 100))).toHaveLength(100)
    expect(printOrderStripeLines(Array.from({ length: 150 }, () => pack))).toHaveLength(1)
    expect(() => printOrderStripeLines(differentlyNamed)).toThrow('Max 100 items per order')
  })
})
