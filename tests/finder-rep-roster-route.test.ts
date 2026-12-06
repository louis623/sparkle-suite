import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GET } from '@/app/api/internal/finder/rep-roster/route'

const { from, select, eq, gt, order, range } = vi.hoisted(() => ({
  from: vi.fn(),
  select: vi.fn(),
  eq: vi.fn(),
  gt: vi.fn(),
  order: vi.fn(),
  range: vi.fn(),
}))

vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => ({ from }) }))

const request = (token = 'fixture-token') => new Request(
  'https://sparkle-suite-smoke.vercel.app/api/internal/finder/rep-roster',
  { headers: { authorization: `Bearer ${token}` } },
)

const fixture = {
  id: 'rep-1',
  email: 'Rep@example.test',
  display_name: 'Display Name',
  business_name: 'Business Name',
  public_site_slug: 'test-rep',
  profile_photo_url: 'https://example.test/avatar.webp',
}

describe('Finder reconciliation roster', () => {
  beforeEach(() => {
    vi.stubEnv('SPARKLE_FINDER_TO_SUITE_ROSTER_TOKEN', 'fixture-token')
    vi.stubEnv('VERCEL_ENV', 'preview')
    vi.stubEnv('VERCEL_PROJECT_ID', 'prj_VTY0rpz2O3VBJqJv69iBz8tzLexQ')
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://pukemqiwlyqmyytxkdmo.supabase.co')
    from.mockReturnValue({ select })
    select.mockReturnValue({ eq })
    eq.mockReturnValue({ eq, gt })
    gt.mockReturnValue({ order })
    order.mockReturnValue({ range })
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.resetAllMocks()
  })

  it('requires the configured bearer and refuses other DB targets before querying', async () => {
    expect((await GET(request('wrong-token'))).status).toBe(401)
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://another-project.supabase.co')
    expect((await GET(request())).status).toBe(503)
    expect(from).not.toHaveBeenCalled()
  })

  it('queries active paying customers and returns the Finder contract with name and photo', async () => {
    range.mockResolvedValue({ data: [fixture], error: null, count: 1 })
    const result = await GET(request())

    expect(result.status).toBe(200)
    expect(result.headers.get('cache-control')).toBe('no-store')
    expect(from).toHaveBeenCalledWith('reps')
    expect(select).toHaveBeenCalledWith(expect.stringContaining('subscriptions!inner()'), { count: 'exact' })
    expect(eq.mock.calls).toEqual([
      ['status', 'active'],
      ['account_classification', 'customer'],
      ['subscriptions.status', 'active'],
    ])
    expect(gt).toHaveBeenCalledWith('subscriptions.monthly_amount', 0)
    expect(await result.json()).toEqual({
      environment: 'smoke',
      generated_at: expect.any(String),
      count: 1,
      reps: [{
        id: 'rep-1',
        email: 'rep@example.test',
        display_name: 'Display Name',
        business_name: 'Business Name',
        public_site_slug: 'test-rep',
        status: 'active',
        account_classification: 'customer',
        subscription_status: 'active',
        avatarUrl: 'https://example.test/avatar.webp',
      }],
    })
  })

  it('continues after a short page until every counted row is present', async () => {
    range
      .mockResolvedValueOnce({ data: [fixture], error: null, count: 2 })
      .mockResolvedValueOnce({
        data: [{ ...fixture, id: 'rep-2', email: 'second@example.test', profile_photo_url: null }],
        error: null,
        count: 2,
      })

    const result = await GET(request())
    expect(result.status).toBe(200)
    expect(range.mock.calls).toEqual([[0, 499], [1, 500]])
    expect(await result.json()).toMatchObject({
      count: 2,
      reps: [{ id: 'rep-1' }, { id: 'rep-2', avatarUrl: null }],
    })
  })

  it('fails without a partial roster if two rows share a login email', async () => {
    range.mockResolvedValue({ data: [fixture, { ...fixture, id: 'rep-2' }], error: null, count: 2 })
    const result = await GET(request())
    expect(result.status).toBe(503)
    expect(await result.json()).toEqual({ error: 'Roster is unavailable.' })
  })
})
