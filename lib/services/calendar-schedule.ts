import type { CalendarEvent, RecurringShowInput } from './types'

export const MAX_SHOW_DURATION_MINUTES = 14 * 60
export const MAX_SHOW_OCCURRENCES = 180

export function showEndTime(event: Pick<CalendarEvent, 'eventTime' | 'durationMinutes'>) {
  return Date.parse(event.eventTime) + (event.durationMinutes ?? 60) * 60_000
}

export function isPastShowGrace(event: CalendarEvent, now = Date.now()) {
  return Date.parse(event.eventTime) < now && showEndTime(event) + 30 * 60_000 < now
}

export function findShowOverlap(
  events: CalendarEvent[],
  start: string,
  durationMinutes: number,
  ignoreId?: string,
) {
  const startTime = Date.parse(start)
  const endTime = startTime + durationMinutes * 60_000
  return events.find((event) => (
    event.id !== ignoreId &&
    (event.status === 'scheduled' || event.status === 'live') &&
    Date.parse(event.eventTime) < endTime &&
    showEndTime(event) > startTime
  ))
}

export function getRecurringOccurrenceCount(recurring: RecurringShowInput): number {
  if (recurring.occurrenceCount !== undefined) {
    return recurring.occurrenceCount
  }

  if (recurring.cadence === 'daily') {
    if (recurring.duration === '1_month') return 30
    if (recurring.duration === '3_months') return 90
    return MAX_SHOW_OCCURRENCES
  }

  if (recurring.cadence === 'weekday') {
    if (recurring.duration === '1_month') return 23
    if (recurring.duration === '3_months') return 66
    return 130
  }

  if (recurring.duration === '1_month') return 4
  if (recurring.duration === '3_months') return 13
  return 26
}
