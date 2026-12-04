import type { SupabaseClient } from '@supabase/supabase-js'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { finishPrintOrder } from '@/lib/workspace/card-qr/print-order'
import { sendPrintOrderApproval, sendPrintOrderConfirmation } from '@/lib/workspace/card-qr/print-order-emails'

vi.mock('@/lib/workspace/card-qr/print-order-emails', () => ({
  sendPrintOrderApproval: vi.fn(),
  sendPrintOrderConfirmation: vi.fn(),
}))

const session = {
  id: 'cs_test_fixture', mode: 'payment', livemode: false, payment_status: 'paid',
  amount_total: 25000, currency: 'usd', client_reference_id: 'rep',
  metadata: {
    sparkle_product: 'workspace_print_order', print_order_id: 'order',
    order_number: 'SS-ORD-000100', amount_cents: '25000', item_count: '2',
    rep_id: 'rep', environment: 'smoke',
  },
}

describe('print order fulfillment', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.stubEnv('SPARKLE_ENVIRONMENT', 'smoke')
    vi.stubEnv('NEXT_PUBLIC_SPARKLE_ENVIRONMENT', 'smoke')
  })

  it('leaves unrelated sessions alone and refuses mismatched payment details', async () => {
    const rpc = vi.fn()
    const db = { rpc } as unknown as SupabaseClient
    expect(await finishPrintOrder({ ...session, metadata: null }, 'webhook', true, db)).toEqual({ status: 'ignored' })
    for (const change of [{ livemode: true }, { amount_total: 10_000 }, { client_reference_id: 'other' }, { payment_status: 'unpaid' }]) {
      expect(await finishPrintOrder({ ...session, ...change }, 'webhook', true, db)).toEqual({ status: 'refused' })
    }
    expect(rpc).not.toHaveBeenCalled()
  })

  it('uses the transactional payment claim to send each email once', async () => {
    const rpc = vi.fn().mockResolvedValueOnce({ data: 'paid' }).mockResolvedValueOnce({ data: 'already_paid' })
    const db = { rpc } as unknown as SupabaseClient
    const results = await Promise.all([
      finishPrintOrder(session, 'webhook', true, db), finishPrintOrder(session, 'success_page', true, db),
    ])
    expect(results.map(result => result.status)).toEqual(['paid', 'already_paid'])
    expect(rpc).toHaveBeenCalledWith('card_qr_finish_print_order', expect.objectContaining({
      p_order: 'order', p_rep: 'rep', p_total: 25000, p_items: 2, p_paid: true,
    }))
    expect(sendPrintOrderApproval).toHaveBeenCalledTimes(1)
    expect(sendPrintOrderConfirmation).toHaveBeenCalledTimes(1)
  })

  it('expires only the matching order and sends no email', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: 'expired' })
    const db = { rpc } as unknown as SupabaseClient
    expect(await finishPrintOrder({ ...session, payment_status: 'unpaid' }, 'webhook', false, db))
      .toMatchObject({ status: 'expired' })
    expect(rpc).toHaveBeenCalledWith('card_qr_finish_print_order', expect.objectContaining({ p_paid: false }))
    expect(sendPrintOrderApproval).not.toHaveBeenCalled()
  })
})
