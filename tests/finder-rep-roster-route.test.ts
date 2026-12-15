import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GET } from '@/app/api/internal/finder/rep-roster/route'

const { from, select, eq, inFilter, order, range } = vi.hoisted(() => ({
  from: vi.fn(),
  select: vi.fn(),
  eq: vi.fn(),
  inFilter: vi.fn(),
  order: vi.fn(),
  range: vi.fn(),
}))

vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => ({ from }) }))

const smokeOrigin = 'https://sparkle-suite-smoke.vercel.app'
const liveOrigin = 'https://www.yoursparklesuite.com'
const request = (token = 'fixture-token', origin = smokeOrigin) => new Request(
  `${origin}/api/internal/finder/rep-roster`,
  { headers: { authorization: `Bearer ${token}` } },
)

const fixture = {
  id: 'rep-1',
  email: 'Rep@example.test',
  display_name: 'Display Name',
  business_name: 'Business Name',
  public_site_slug: 'test-rep',
  profile_photo_url: 'https://example.test/avatar.webp',
  subscriptions: { status: 'active' },
}

describe('Finder reconciliation roster', () => {
  beforeEach(() => {
    vi.stubEnv('SPARKLE_FINDER_TO_SUITE_ROSTER_TOKEN', 'fixture-token')
    vi.stubEnv('VERCEL_ENV', 'preview')
    vi.stubEnv('VERCEL_PROJECT_ID', 'prj_VTY0rpz2O3VBJqJv69iBz8tzLexQ')
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://pukemqiwlyqmyytxkdmo.supabase.co')
    from.mockReturnValue({ select })
    select.mockReturnValue({ eq })
    eq.mockReturnValue({ eq, in: inFilter })
    inFilter.mockReturnValue({ order })
    order.mockReturnValue({ range })
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.resetAllMocks()
  })

  it('requires the configured bearer and refuses other DB targets before querying', async () => {
    expect((await GET(request('wrong-token'))).status).toBe(401)
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://bqhzfkgkjyuhlsozpylf.supabase.co')
    expect((await GET(request())).status).toBe(503)
    expect(from).not.toHaveBeenCalled()
  })

  it('filters for eligible customer entitlements and returns the Finder contract with name and photo', async () => {
    range.mockResolvedValue({ data: [fixture], error: null, count: 1 })
    const result = await GET(request())

    expect(result.status).toBe(200)
    expect(result.headers.get('cache-control')).toBe('no-store')
    expect(from).toHaveBeenCalledWith('reps')
    expect(select).toHaveBeenCalledWith(expect.stringContaining('subscriptions!inner(status)'), { count: 'exact' })
    expect(eq.mock.calls).toEqual([
      ['status', 'active'],
      ['account_classification', 'customer'],
    ])
    expect(inFilter).toHaveBeenCalledWith('subscriptions.status', ['active', 'trialing'])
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
      skipped: [],
    })
  })

  it('returns one valid rep and skips a row without the required Finder slug', async () => {
    range
      .mockResolvedValueOnce({
        data: [{ ...fixture, id: 'rep-0', email: 'skipped@example.test', public_site_slug: ' ' }],
        error: null,
        count: 2,
      })
      .mockResolvedValueOnce({ data: [fixture], error: null, count: 2 })

    const result = await GET(request())

    expect(result.status).toBe(200)
    expect(range.mock.calls).toEqual([[0, 499], [1, 500]])
    expect(await result.json()).toEqual({
      environment: 'smoke',
      generated_at: expect.any(String),
      count: 1,
      reps: [expect.objectContaining({ id: 'rep-1' })],
      skipped: [{ id: 'rep-0', reason: 'missing_public_site_slug' }],
    })
  })

  it('includes trialing and zero-price entitlements and emits each rep once', async () => {
    range.mockResolvedValue({
      data: [
        { ...fixture, subscriptions: [{ status: 'trialing', monthly_amount: 0 }] },
        {
          ...fixture,
          id: 'rep-2',
          email: 'second@example.test',
          subscriptions: [{ status: 'trialing' }, { status: 'active', monthly_amount: 0 }],
        },
      ],
      error: null,
      count: 2,
    })

    const result = await GET(request())
    expect(result.status).toBe(200)
    expect(await result.json()).toMatchObject({
      count: 2,
      reps: [
        { id: 'rep-1', subscription_status: 'trialing' },
        { id: 'rep-2', subscription_status: 'active' },
      ],
    })
  })

  it('serves the Live roster only on the canonical production origin with the Live project and database', async () => {
    vi.stubEnv('VERCEL_ENV', 'production')
    vi.stubEnv('VERCEL_PROJECT_ID', 'prj_zCKmYDx1Sbs9hA1Lokzdv9Qm0TM3')
    const liveRequest = request('fixture-token', liveOrigin)
    expect((await GET(liveRequest)).status).toBe(503)

    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://bqhzfkgkjyuhlsozpylf.supabase.co')
    expect((await GET(request())).status).toBe(503)
    vi.stubEnv('VERCEL_ENV', 'preview')
    expect((await GET(liveRequest)).status).toBe(503)
    vi.stubEnv('VERCEL_ENV', 'production')
    vi.stubEnv('VERCEL_PROJECT_ID', 'prj_VTY0rpz2O3VBJqJv69iBz8tzLexQ')
    expect((await GET(liveRequest)).status).toBe(503)
    expect(from).not.toHaveBeenCalled()

    vi.stubEnv('VERCEL_PROJECT_ID', 'prj_zCKmYDx1Sbs9hA1Lokzdv9Qm0TM3')
    range.mockResolvedValue({ data: [fixture], error: null, count: 1 })
    const result = await GET(liveRequest)
    expect(result.status).toBe(200)
    expect(await result.json()).toMatchObject({ environment: 'live', count: 1 })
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

  it('skips both rows sharing a login email and returns the unrelated rep', async () => {
    range.mockResolvedValue({
      data: [fixture, { ...fixture, id: 'rep-2' }, { ...fixture, id: 'rep-3', email: 'other@example.test' }],
      error: null,
      count: 3,
    })
    const result = await GET(request())

    expect(result.status).toBe(200)
    expect(await result.json()).toMatchObject({
      count: 1,
      reps: [{ id: 'rep-3' }],
      skipped: [
        { id: 'rep-1', reason: 'duplicate_identity' },
        { id: 'rep-2', reason: 'duplicate_identity' },
      ],
    })
  })

  it('returns 503 when every row is skipped', async () => {
    range.mockResolvedValue({ data: [fixture, { ...fixture, id: 'rep-2' }], error: null, count: 2 })
    const result = await GET(request())
    expect(result.status).toBe(503)
    expect(await result.json()).toEqual({ error: 'Roster is unavailable.' })
  })
})
