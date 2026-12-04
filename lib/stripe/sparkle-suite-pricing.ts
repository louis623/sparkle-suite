export type SparkleSuitePricingTier = 'founder' | 'standard'

export interface SparkleSuitePriceIds {
  buildFee?: string
  founderMonthly?: string
  standardMonthly?: string
}

export interface SparkleSuiteCheckoutLineItem {
  price: string
  quantity: 1
}

export interface SparkleSuiteCheckoutPriceDataLineItem {
  price_data: {
    currency: 'usd'
    unit_amount: number
    product_data: {
      name: string
      metadata?: Record<string, string>
    }
    recurring?: {
      interval: 'month'
    }
  }
  quantity: 1
}

export interface SparkleSuiteCheckoutPricingReady {
  ok: true
  lineItems: [SparkleSuiteCheckoutLineItem]
  metadata: {
    pricing_tier: 'standard'
    build_fee_charged: 'false'
    monthly_price_id: string
  }
}

export interface SparkleSuiteCheckoutPricingBlocked {
  ok: false
  missingEnv: string[]
}

export type SparkleSuiteCheckoutPricing =
  | SparkleSuiteCheckoutPricingReady
  | SparkleSuiteCheckoutPricingBlocked

export const TEST_BUYER_CHECKOUT_AMOUNT_CENTS = 50
export const FOUNDER_PRICING_REP_LIMIT = 20
export const SPARKLE_SUITE_MONTHLY_CENTS = 4999

export interface SparkleSuiteTestBuyerCheckoutPricing {
  ok: true
  tier: 'standard'
  founderSequence: null
  lineItems: [SparkleSuiteCheckoutPriceDataLineItem]
  metadata: {
    pricing_tier: 'standard'
    founder_sequence: ''
    build_fee_charged: 'false'
    founder_rate_months: ''
    build_fee_price_id: 'test_buyer_no_build_fee'
    monthly_price_id: 'test_buyer_price_data_50_cents'
    test_buyer_checkout: 'true'
    production_pricing: 'false'
  }
}

export function getMissingSparkleSuitePriceEnv(
  priceIds: SparkleSuitePriceIds,
): string[] {
  return priceIds.founderMonthly ? [] : ['STRIPE_PRICE_FOUNDER_MONTHLY']
}

export function buildSparkleSuiteCheckoutPricing(
  priceIds: SparkleSuitePriceIds,
): SparkleSuiteCheckoutPricing {
  const monthlyPrice = priceIds.founderMonthly
  if (!monthlyPrice) {
    return { ok: false, missingEnv: getMissingSparkleSuitePriceEnv(priceIds) }
  }

  return {
    ok: true,
    lineItems: [{ price: monthlyPrice, quantity: 1 }],
    metadata: {
      pricing_tier: 'standard',
      build_fee_charged: 'false',
      monthly_price_id: monthlyPrice,
    },
  }
}

export function buildSparkleSuiteTestBuyerCheckoutPricing(): SparkleSuiteTestBuyerCheckoutPricing {
  return {
    ok: true,
    tier: 'standard',
    founderSequence: null,
    lineItems: [
      {
        price_data: {
          currency: 'usd',
          unit_amount: TEST_BUYER_CHECKOUT_AMOUNT_CENTS,
          product_data: {
            name: 'Sparkle Suite test buyer subscription',
            metadata: {
              sparkle_suite_launch: 'test_buyer_walkthrough',
              production_pricing: 'false',
            },
          },
          recurring: {
            interval: 'month',
          },
        },
        quantity: 1,
      },
    ],
    metadata: {
      pricing_tier: 'standard',
      founder_sequence: '',
      build_fee_charged: 'false',
      founder_rate_months: '',
      build_fee_price_id: 'test_buyer_no_build_fee',
      monthly_price_id: 'test_buyer_price_data_50_cents',
      test_buyer_checkout: 'true',
      production_pricing: 'false',
    },
  }
}
