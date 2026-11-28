export const DEFAULT_REP_TIME_ZONE = 'America/New_York'

// Store a geographic IANA region, never an abbreviation such as MST or EDT.
// Regions carry daylight-saving rules, while abbreviations are fixed or
// ambiguous and can move a show by an hour.
export const US_REP_TIME_ZONES = [
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Phoenix',
  'America/Los_Angeles',
  'America/Anchorage',
  'Pacific/Honolulu',
] as const

export const US_REP_TIME_ZONE_LABELS: Record<(typeof US_REP_TIME_ZONES)[number], string> = {
  'America/New_York': 'Eastern time',
  'America/Chicago': 'Central time',
  'America/Denver': 'Mountain time',
  'America/Phoenix': 'Arizona time (no daylight saving)',
  'America/Los_Angeles': 'Pacific time',
  'America/Anchorage': 'Alaska time',
  'Pacific/Honolulu': 'Hawaii time',
}

export function assertValidTimeZone(timeZone: string | undefined): string {
  const normalized = timeZone?.trim() || DEFAULT_REP_TIME_ZONE

  if (!normalized.includes('/')) {
    throw new Error('timeZone must be a valid IANA timezone')
  }

  try {
    const canonical = new Intl.DateTimeFormat('en-US', { timeZone: normalized })
      .resolvedOptions().timeZone
    if (!canonical.includes('/')) throw new Error('timeZone must be a valid IANA timezone')
    return canonical
  } catch {
    throw new Error('timeZone must be a valid IANA timezone')
  }
}

export function formatEventTimeForZone(eventTime: string, timeZone: string) {
  return new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    timeZone,
    timeZoneName: 'short',
  }).format(new Date(eventTime))
}

export function formatEventDateForZone(eventTime: string, timeZone: string) {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone,
  }).format(new Date(eventTime))
}

export type ZonedDateTimeParts = {
  year: number
  month: number
  day: number
  hour: number
  minute: number
  second: number
  millisecond: number
}

const partFormatters = new Map<string, Intl.DateTimeFormat>()

function getPartFormatter(timeZone: string) {
  const existing = partFormatters.get(timeZone)
  if (existing) return existing
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  })
  partFormatters.set(timeZone, formatter)
  return formatter
}

export function getZonedDateTimeParts(date: Date, timeZone: string): ZonedDateTimeParts {
  const formatter = getPartFormatter(timeZone)
  const values = Object.fromEntries(
    formatter.formatToParts(date).map((part) => [part.type, part.value]),
  )
  return {
    year: Number(values.year),
    month: Number(values.month),
    day: Number(values.day),
    hour: Number(values.hour),
    minute: Number(values.minute),
    second: Number(values.second),
    millisecond: date.getUTCMilliseconds(),
  }
}

function localPartsToUtcMs(parts: ZonedDateTimeParts): number {
  return Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
    parts.millisecond,
  )
}

export function addDaysToLocalDate(parts: ZonedDateTimeParts, days: number): ZonedDateTimeParts {
  const date = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + days))
  return {
    ...parts,
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
  }
}

export function zonedLocalTimeToIso(parts: ZonedDateTimeParts, timeZone: string): string {
  const targetLocalMs = localPartsToUtcMs(parts)
  let utcMs = targetLocalMs

  for (let attempt = 0; attempt < 4; attempt += 1) {
    const observed = getZonedDateTimeParts(new Date(utcMs), timeZone)
    const delta = targetLocalMs - localPartsToUtcMs(observed)
    if (delta === 0) break
    utcMs += delta
  }

  return new Date(utcMs).toISOString()
}

export function showDateKey(date: Date | string, timeZone: string): string {
  const { year, month, day } = getZonedDateTimeParts(new Date(date), timeZone)
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

export function showLocalTimeToIso(date: string, clock: string, timeZone: string): string {
  const [year, month, day] = date.split('-').map(Number)
  const [hour, minute] = clock.split(':').map(Number)
  return zonedLocalTimeToIso({ year, month, day, hour, minute, second: 0, millisecond: 0 }, timeZone)
}
