import type { CalendarEvent } from '@/lib/services/types'
import { DEFAULT_REP_TIME_ZONE as DEFAULT_CALENDAR_TIME_ZONE, showDateKey } from '@/lib/services/calendar-timezone'
import { isPastShowGrace } from '@/lib/services/calendar-schedule'

type CalendarDayCell = {
  isoDate: string
  dayNumber: number
  isCurrentMonth: boolean
  isToday: boolean
  events: CalendarEvent[]
}

export const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
export const CALENDAR_STATUS_LABELS = {
  scheduled: 'Scheduled',
  live: 'Live now',
  completed: 'Completed',
  cancelled: 'Cancelled',
  past: 'Past',
}

export function getCalendarEventTitle(event: CalendarEvent) {
  const title = event.title?.trim()
  if (title) return title

  const description = event.description?.trim()
  if (description) return description

  return `${event.platform} live`
}

export function getCalendarEventTone(event: CalendarEvent, now: number) {
  if ((event.status === 'scheduled' || event.status === 'completed') && isPastShowGrace(event, now)) {
    return 'past'
  }
  return event.status
}

export function getCalendarEventStatusLabel(event: CalendarEvent, now = Date.now()) {
  return CALENDAR_STATUS_LABELS[getCalendarEventTone(event, now)]
}

export function getShowCalendarMetrics(
  monthEvents: CalendarEvent[],
  month: string,
  timeZone = DEFAULT_CALENDAR_TIME_ZONE,
  now = Date.now(),
) {
  const counts = { thisMonthCount: 0, upcomingCount: 0, recurringCount: 0, recentCount: 0 }
  for (const event of monthEvents) {
    if (!showDateKey(event.eventTime, timeZone).startsWith(month)) continue
    counts.thisMonthCount++
    if (event.status === 'scheduled' && Date.parse(event.eventTime) > now) counts.upcomingCount++
    if (event.isRecurring && event.status !== 'cancelled') counts.recurringCount++
    if (event.status === 'completed' || event.status === 'cancelled' || getCalendarEventTone(event, now) === 'past') {
      counts.recentCount++
    }
  }
  return counts
}

export function buildShowCalendarCells(
  events: CalendarEvent[],
  referenceDate = new Date(),
  timeZone = DEFAULT_CALENDAR_TIME_ZONE,
  today = referenceDate,
): CalendarDayCell[] {
  const month = showDateKey(referenceDate, timeZone).slice(0, 7)
  const monthStart = new Date(`${month}-01T00:00:00Z`)
  const gridStart = new Date(monthStart)
  gridStart.setUTCDate(monthStart.getUTCDate() - monthStart.getUTCDay())
  const todayKey = showDateKey(today, timeZone)
  const eventsByDay = new Map<string, CalendarEvent[]>()

  for (const event of events) {
    const key = showDateKey(event.eventTime, timeZone)
    const existing = eventsByDay.get(key) ?? []
    existing.push(event)
    eventsByDay.set(key, existing)
  }

  return Array.from({ length: 42 }, (_, index) => {
    const cellDate = new Date(gridStart)
    cellDate.setUTCDate(gridStart.getUTCDate() + index)
    const isoDate = cellDate.toISOString().slice(0, 10)
    return {
      isoDate,
      dayNumber: cellDate.getUTCDate(),
      isCurrentMonth: isoDate.startsWith(month),
      isToday: isoDate === todayKey,
      events: eventsByDay.get(isoDate) ?? [],
    }
  })
}

export function formatCalendarEventDate(
  eventTime: string,
  timeZone = DEFAULT_CALENDAR_TIME_ZONE,
) {
  return new Date(eventTime).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone,
  })
}

export function formatCalendarEventTime(
  eventTime: string,
  timeZone = DEFAULT_CALENDAR_TIME_ZONE,
) {
  return new Date(eventTime).toLocaleString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    timeZone,
    timeZoneName: 'short',
  })
}

export function formatCalendarEventEndTime(
  eventTime: string,
  durationMinutes: number,
  timeZone = DEFAULT_CALENDAR_TIME_ZONE,
) {
  const endTime = new Date(Date.parse(eventTime) + durationMinutes * 60_000)
  return endTime.toLocaleString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    timeZone,
    timeZoneName: 'short',
  })
}

export function formatCalendarDuration(durationMinutes: number) {
  if (durationMinutes < 60) return `${durationMinutes} minutes`

  const hours = Math.floor(durationMinutes / 60)
  const minutes = durationMinutes % 60
  const hourLabel = `${hours} ${hours === 1 ? 'hour' : 'hours'}`
  if (minutes === 0) return hourLabel
  return `${hourLabel} ${minutes} minutes`
}

export function formatCalendarRecurrence(event: CalendarEvent) {
  if (!event.isRecurring) return 'One-time show'

  const cadence =
    event.recurrenceRule === 'daily'
      ? 'Daily'
      : event.recurrenceRule === 'weekday'
        ? 'Weekday'
      : event.recurrenceRule === 'weekly'
        ? 'Weekly'
        : 'Recurring'
  return `${cadence} series`
}

type CalendarEventDetailGroup = {
  label: string
  value?: string
  items?: string[]
}

export function getCalendarEventDetailGroups(
  event: CalendarEvent,
): CalendarEventDetailGroup[] {
  const title = getCalendarEventTitle(event)
  const timeZone = event.timeZone ?? DEFAULT_CALENDAR_TIME_ZONE
  const discountCodes =
    event.discountCodes.length > 0
      ? event.discountCodes.map((discount) =>
          discount.description
            ? `${discount.code}: ${discount.description}`
            : discount.code,
        )
      : ['No discount codes listed']
  const featuredCollections =
    event.featuredCollections && event.featuredCollections.length > 0
      ? event.featuredCollections
      : ['No featured collections listed']

  return [
    { label: 'Title', value: title },
    { label: 'Status', value: getCalendarEventStatusLabel(event) },
    { label: 'Platform', value: event.platform },
    {
      label: 'Date and time',
      value: `${formatCalendarEventDate(event.eventTime, timeZone)} at ${formatCalendarEventTime(
        event.eventTime,
        timeZone,
      )}`,
    },
    {
      label: 'End time',
      value: formatCalendarEventEndTime(
        event.eventTime,
        event.durationMinutes,
        timeZone,
      ),
    },
    { label: 'Duration', value: formatCalendarDuration(event.durationMinutes) },
    { label: 'Time zone', value: timeZone },
    { label: 'Recurrence', value: formatCalendarRecurrence(event) },
    { label: 'Discount codes', items: discountCodes },
    { label: 'Featured collections', items: featuredCollections },
    { label: 'Description', value: event.description?.trim() || 'No description' },
  ]
}
