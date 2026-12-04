import type { CardQrDesign } from './design'
import type { PostcardOptions } from './postcard-options'
import type { CardQrPackQuantity } from './pricing'

export interface PrintCartItem {
  id: string
  product: 'business_cards' | 'postcards'
  quantity: CardQrPackQuantity
  amountCents: number
  theme: string
  themeLabel: string
  design: CardQrDesign
  postcardOptions: PostcardOptions | null
  socials: Array<{ handle: string; platform: string }>
  approvedAt: string
  thumbnail: string
}

export const PRINT_ORDER_LIMIT_MESSAGE = 'Max 100 items per order'
