import type { CardQrPack, CardQrPackQuantity } from './pricing'

export const POSTCARD_PACKS: Record<CardQrPackQuantity, CardQrPack> = {
  500: { quantity: 500, amountCents: 15_000, label: '500 postcards', priceLabel: '$150' },
  1000: { quantity: 1000, amountCents: 23_000, label: '1,000 postcards', priceLabel: '$230' },
}

export const POSTCARD_PRINT_SPEC = {
  trim: '6 × 4 in',
  bleed: '0.125 in',
  safe: '0.125 in',
  stock: 'UV-coated front, uncoated back',
} as const

export const POSTCARD_FULFILLMENT_COPY =
  'Order received. Watch your email for your order number. Expect your postcards in about 14 business days.'
