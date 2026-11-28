import type { CalendarEvent } from '@/lib/services/types'

export type MonthPayload = {
  events: CalendarEvent[]
  truncated: boolean
  completedAllTime: number
  upcomingCount: number
}

export async function readCalendarRange(from: string, to: string, signal?: AbortSignal): Promise<MonthPayload> {
  const params = new URLSearchParams({ from, to })
  const response = await fetch(`/api/nic-nac/calendar-summary?${params}`, { credentials: 'include', signal })
  if (!response.ok) throw new Error('Could not load calendar shows.')
  return response.json()
}

export async function writeCalendar(action: string, body: object, method = 'POST') {
  const response = await fetch(`/api/nic-nac/calendar/${action}`, {
    method, credentials: 'include',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
  const result = await response.json().catch(() => ({})) as {
    event?: CalendarEvent
    events?: CalendarEvent[]
    undo?: string
    partial?: boolean
    error?: string
    code?: string
  }
  if (!response.ok) {
    throw Object.assign(new Error(result.error || 'Unable to save the calendar change.'), { code: result.code })
  }
  return result
}
