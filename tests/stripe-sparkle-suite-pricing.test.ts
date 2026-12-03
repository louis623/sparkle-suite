import { describe, expect, it } from 'vitest'

import {
  buildSparkleSuiteCheckoutPricing,
  buildSparkleSuiteTestBuyerCheckoutPricing,
  getMissingSparkleSuitePriceEnv,
  TEST_BUYER_CHECKOUT_AMOUNT_CENTS,
} from '@/lib/stripe/sparkle-suite-pricing'

describe('Sparkle Suite checkout pricing', () => {
  const priceIds = {
    buildFee: 'price_build_fee',
    founderMonthly: 'price_founder_monthly',
    standardMonthly: 'price_standard_monthly',
  }

  it('uses exactly one monthly item even when retired prices are supplied', () => {
    expect(buildSparkleSuiteCheckoutPricing(priceIds)).toEqual({
      ok: true,
      lineItems: [{ price: 'price_founder_monthly', quantity: 1 }],
      metadata: {
        pricing_tier: 'standard',
        build_fee_charged: 'false',
        monthly_price_id: 'price_founder_monthly',
      },
    })
  })

  it('requires only the monthly Stripe price ID', () => {
    expect(getMissingSparkleSuitePriceEnv({ founderMonthly: 'price_monthly' })).toEqual([])
    expect(buildSparkleSuiteCheckoutPricing({})).toEqual({
      ok: false,
      missingEnv: ['STRIPE_PRICE_FOUNDER_MONTHLY'],
    })
  })

  it('builds a local-only Stripe test buyer checkout at Stripe minimum amount', () => {
    const result = buildSparkleSuiteTestBuyerCheckoutPricing()

    expect(result.lineItems).toEqual([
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
    ])
    expect(result.metadata).toEqual({
      pricing_tier: 'standard',
      founder_sequence: '',
      build_fee_charged: 'false',
      founder_rate_months: '',
      build_fee_price_id: 'test_buyer_no_build_fee',
      monthly_price_id: 'test_buyer_price_data_50_cents',
      test_buyer_checkout: 'true',
      production_pricing: 'false',
    })
  })
})
