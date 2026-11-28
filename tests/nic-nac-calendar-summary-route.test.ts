import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const getAuthenticatedNicNacContextMock = vi.fn()
const listMyShowsMock = vi.fn()
const listCalendarRangeMock = vi.fn()
const getCompletedShowCountMock = vi.fn()
const getUpcomingShowCountMock = vi.fn()
const cancelShowMock = vi.fn()
const undoShowCancellationMock = vi.fn()
vi.mock('@/lib/nic-nac/audit', () => ({ writeTradeActionAudit: vi.fn() }))

vi.mock('@/lib/nic-nac/auth', () => ({
  AuthError: class AuthError extends Error {},
  getAuthenticatedNicNacContext: (...args: unknown[]) =>
    getAuthenticatedNicNacContextMock(...args),
  getPaidNicNacContext: (...args: unknown[]) =>
    getAuthenticatedNicNacContextMock(...args),
}))

vi.mock('@/lib/services/calendar', () => ({
  listMyShows: (...args: unknown[]) => listMyShowsMock(...args),
  listShowCalendarRange: (...args: unknown[]) => listCalendarRangeMock(...args),
  getCompletedShowCount: (...args: unknown[]) => getCompletedShowCountMock(...args),
  getUpcomingShowCount: (...args: unknown[]) => getUpcomingShowCountMock(...args),
  cancelShow: (...args: unknown[]) => cancelShowMock(...args),
  undoShowCancellation: (...args: unknown[]) => undoShowCancellationMock(...args),
}))

import { GET } from '@/app/api/nic-nac/calendar-summary/route'
import { POST as create } from '@/app/api/nic-nac/calendar/create/route'
import { PATCH as edit } from '@/app/api/nic-nac/calendar/edit/route'
import { POST as cancel, PATCH as undo } from '@/app/api/nic-nac/calendar/cancel/route'
import { AuthError } from '@/lib/nic-nac/auth'

describe('GET /api/nic-nac/calendar-summary', () => {
  beforeEach(() => {
    getAuthenticatedNicNacContextMock.mockReset()
    listMyShowsMock.mockReset()
    listCalendarRangeMock.mockReset()
  })

  it('returns upcoming and recent shows for the authenticated rep', async () => {
    getAuthenticatedNicNacContextMock.mockResolvedValueOnce({
      repId: 'rep-1',
      rep: { id: 'rep-1' },
      supabase: { marker: 'supabase' },
    })
    listMyShowsMock
      .mockResolvedValueOnce({
        events: [{ id: 'show-1', title: 'Thursday reveal' }],
        totalCount: 1,
      })
      .mockResolvedValueOnce({
        events: [{ id: 'show-2', title: 'Launch party' }],
        totalCount: 1,
      })

    const response = await GET(
      new Request(
        'http://localhost/api/nic-nac/calendar-summary?upcoming=180&history=60',
      ),
    )

    expect(listMyShowsMock).toHaveBeenNthCalledWith(
      1,
      { marker: 'supabase' },
      'rep-1',
      {
        upcoming: true,
        limit: 180,
      },
    )
    expect(listMyShowsMock).toHaveBeenNthCalledWith(
      2,
      { marker: 'supabase' },
      'rep-1',
      {
        upcoming: false,
        pastOnly: true,
        limit: 60,
        status: ['completed', 'cancelled'],
      },
    )
    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({
      upcomingEvents: [{ id: 'show-1', title: 'Thursday reveal' }],
      recentEvents: [{ id: 'show-2', title: 'Launch party' }],
    })
  })

  it('returns 400 for an invalid upcoming limit', async () => {
    const response = await GET(
      new Request('http://localhost/api/nic-nac/calendar-summary?upcoming=nope'),
    )

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({
      error: 'upcoming must be a whole number between 1 and 180.',
    })
  })

  it('returns 400 for an invalid history limit', async () => {
    const response = await GET(
      new Request('http://localhost/api/nic-nac/calendar-summary?history=nope'),
    )

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({
      error: 'history must be a whole number between 1 and 180.',
    })
  })

  it.each([
    ['upcoming', '8abc'],
    ['upcoming', '1.5'],
    ['upcoming', '0'],
    ['upcoming', '-1'],
    ['upcoming', '181'],
    ['history', '4abc'],
    ['history', '2.5'],
    ['history', '0'],
    ['history', '-1'],
    ['history', '181'],
  ])('returns 400 when %s has invalid limit %s', async (key, value) => {
    const response = await GET(
      new Request(`http://localhost/api/nic-nac/calendar-summary?${key}=${value}`),
    )

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({
      error: `${key} must be a whole number between 1 and 180.`,
    })
    expect(listMyShowsMock).not.toHaveBeenCalled()
  })

  it('returns 401 when the rep is not signed in', async () => {
    getAuthenticatedNicNacContextMock.mockRejectedValueOnce(
      new AuthError('Not authenticated'),
    )

    const response = await GET(
      new Request('http://localhost/api/nic-nac/calendar-summary'),
    )

    expect(response.status).toBe(401)
    await expect(response.json()).resolves.toEqual({
      error: 'unauthenticated',
    })
  })
})

describe('Calendar Undo signing secret', () => {
  const eventId = '51000000-0000-4000-8000-000000000002'
  const repId = 'rep-1'
  const supabase = {}
  const request = (method: string, body: object) => new Request('http://localhost/api/nic-nac/calendar/cancel', {
    method, body: JSON.stringify(body),
  })

  beforeEach(() => {
    getAuthenticatedNicNacContextMock.mockReset().mockResolvedValue({ repId, supabase })
    cancelShowMock.mockReset()
    undoShowCancellationMock.mockReset()
  })

  afterEach(() => vi.unstubAllEnvs())

  it('requires the dedicated secret before changing the calendar', async () => {
    vi.stubEnv('CALENDAR_UNDO_SECRET', undefined)
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'test-service-role-key')
    await expect(cancel(request('POST', { eventId, updatedAt: new Date().toISOString() })))
      .resolves.toMatchObject({ status: 503 })
    await expect(undo(request('PATCH', { undo: 'payload.signature' })))
      .resolves.toMatchObject({ status: 503 })
    expect(cancelShowMock).not.toHaveBeenCalled()
    expect(undoShowCancellationMock).not.toHaveBeenCalled()
  })

  it('verifies receipts with the dedicated secret independently of the service role key', async () => {
    const updatedAt = new Date().toISOString()
    const event = { id: eventId, repId, updatedAt, status: 'cancelled' }
    cancelShowMock.mockResolvedValue({ event, previousStatus: 'scheduled' })
    undoShowCancellationMock.mockResolvedValue({ events: [] })
    vi.stubEnv('CALENDAR_UNDO_SECRET', 'test-undo-key')
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'test-service-role-key')
    const cancelled = await cancel(request('POST', { eventId, updatedAt }))
    expect(cancelled.status).toBe(200)
    const { undo: receipt } = await cancelled.json()

    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'changed-service-role-key')
    await expect(undo(request('PATCH', { undo: receipt }))).resolves.toMatchObject({ status: 200 })
    expect(undoShowCancellationMock).toHaveBeenCalledWith(supabase, repId, [eventId], updatedAt, 'scheduled')

    vi.stubEnv('CALENDAR_UNDO_SECRET', 'changed-undo-key')
    await expect(undo(request('PATCH', { undo: receipt }))).resolves.toMatchObject({ status: 409 })
    expect(undoShowCancellationMock).toHaveBeenCalledTimes(1)
  })
})

describe('Calendar month read and writes', () => {
  beforeEach(() => {
    getAuthenticatedNicNacContextMock.mockReset()
    listMyShowsMock.mockReset()
    listCalendarRangeMock.mockReset()
    getCompletedShowCountMock.mockReset()
    getUpcomingShowCountMock.mockReset()
  })

  it('returns the padded Calendar tab range and rep-wide counts independently of truncation', async () => {
    const supabase = { marker: 'supabase' }
    getAuthenticatedNicNacContextMock.mockResolvedValue({ repId: 'rep-1', supabase })
    listCalendarRangeMock.mockResolvedValue({ events: [{ id: 'month-show' }], truncated: true })
    getCompletedShowCountMock.mockResolvedValue(72)
    getUpcomingShowCountMock.mockResolvedValue(181)
    const response = await GET(new Request(
      'http://localhost/api/nic-nac/calendar-summary?from=2027-01-01&to=2027-02-01',
    ))
    expect(listCalendarRangeMock).toHaveBeenCalledWith(
      supabase, 'rep-1', '2026-12-31T00:00:00.000Z', '2027-02-02T00:00:00.000Z',
    )
    expect(listMyShowsMock).not.toHaveBeenCalled()
    expect(getCompletedShowCountMock).toHaveBeenCalledWith(supabase, 'rep-1')
    expect(getUpcomingShowCountMock).toHaveBeenCalledWith(supabase, 'rep-1')
    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({
      events: [{ id: 'month-show' }], truncated: true, completedAllTime: 72, upcomingCount: 181,
    })
  })

  it.each([
    'from=2027-01-01',
    'from=2027-02-31&to=2027-03-02',
    'from=2027-01-01&to=2027-05-01',
    'from=2027-02-01&to=2027-01-01',
  ])('rejects invalid ranges before querying (%s)', async (query) => {
    const response = await GET(new Request(`http://localhost/api/nic-nac/calendar-summary?${query}`))
    expect(response.status).toBe(400)
    expect(getAuthenticatedNicNacContextMock).not.toHaveBeenCalled()
    expect(getCompletedShowCountMock).not.toHaveBeenCalled()
    expect(getUpcomingShowCountMock).not.toHaveBeenCalled()
  })

  it.each([
    ['create', create, 'POST'], ['edit', edit, 'PATCH'], ['cancel', cancel, 'POST'],
    ['undo', undo, 'PATCH'],
  ] as const)('requires authentication before %s', async (action, handler, method) => {
    getAuthenticatedNicNacContextMock.mockRejectedValue(new AuthError('Not authenticated'))
    const response = await handler(new Request(`http://localhost/api/nic-nac/calendar/${action}`, {
      method, body: '{}',
    }))
    expect(response.status).toBe(401)
  })

  it('rejects oversized and overlong create input', async () => {
    getAuthenticatedNicNacContextMock.mockResolvedValue({ repId: 'rep-1', supabase: {} })
    const submit = (body: object) => create(new Request('http://localhost/api/nic-nac/calendar/create', {
      method: 'POST', body: JSON.stringify(body),
    }))
    await expect(submit({ title: 'a'.repeat(17_000) })).resolves.toMatchObject({ status: 413 })
    await expect(submit({
      title: 'a'.repeat(121), platform: 'TikTok', eventTime: '2099-05-01T20:00:00Z',
      timeZone: 'America/New_York', durationMinutes: 60,
      eventIds: ['51000000-0000-4000-8000-000000000002'],
    })).resolves.toMatchObject({ status: 400 })
  })
})
