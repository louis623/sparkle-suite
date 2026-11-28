import { beforeEach, describe, expect, it, vi } from 'vitest'

const getAuthenticatedNicNacContextMock = vi.fn()
const listMyShowsMock = vi.fn()
const listCalendarRangeMock = vi.fn()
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
}))

import { GET } from '@/app/api/nic-nac/calendar-summary/route'
import { POST as create } from '@/app/api/nic-nac/calendar/create/route'
import { PATCH as edit } from '@/app/api/nic-nac/calendar/edit/route'
import { POST as cancel, PATCH as undo } from '@/app/api/nic-nac/calendar/cancel/route'
import { POST as markDone } from '@/app/api/nic-nac/calendar/mark-done/route'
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

describe('Calendar month read and writes', () => {
  beforeEach(() => {
    getAuthenticatedNicNacContextMock.mockReset()
    listMyShowsMock.mockReset()
    listCalendarRangeMock.mockReset()
  })

  it('loads only the padded Calendar tab range and exposes truncation', async () => {
    const supabase = { marker: 'supabase' }
    getAuthenticatedNicNacContextMock.mockResolvedValue({ repId: 'rep-1', supabase })
    listCalendarRangeMock.mockResolvedValue({ events: [{ id: 'month-show' }], truncated: true })
    const response = await GET(new Request(
      'http://localhost/api/nic-nac/calendar-summary?from=2027-01-01&to=2027-02-01',
    ))
    expect(listCalendarRangeMock).toHaveBeenCalledWith(
      supabase, 'rep-1', '2026-12-31T00:00:00.000Z', '2027-02-02T00:00:00.000Z',
    )
    expect(listMyShowsMock).not.toHaveBeenCalled()
    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({ events: [{ id: 'month-show' }], truncated: true })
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
  })

  it.each([
    ['create', create, 'POST'], ['edit', edit, 'PATCH'], ['cancel', cancel, 'POST'],
    ['undo', undo, 'PATCH'], ['mark-done', markDone, 'POST'],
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
