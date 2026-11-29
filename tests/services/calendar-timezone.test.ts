import { describe, expect, it } from 'vitest'
import {
  assertValidTimeZone,
  formatEventTimeForZone,
  showLocalTimeToIso,
  showDateKey,
} from '@/lib/services/calendar-timezone'

describe('calendar timezone helpers', () => {
  it('formats an Eastern-hosted show in Eastern for the rep and Central for a Chicago viewer', () => {
    const eventTime = '2026-06-07T00:00:00.000Z'

    expect(formatEventTimeForZone(eventTime, 'America/New_York')).toContain('8:00 PM')
    expect(formatEventTimeForZone(eventTime, 'America/New_York')).toMatch(/EDT|Eastern/)
    expect(formatEventTimeForZone(eventTime, 'America/Chicago')).toContain('7:00 PM')
    expect(formatEventTimeForZone(eventTime, 'America/Chicago')).toMatch(/CDT|Central/)
  })

  it('rejects invalid timezone names', () => {
    expect(() => assertValidTimeZone('Eastern Standard Time')).toThrow(
      'timeZone must be a valid IANA timezone',
    )
    expect(() => assertValidTimeZone('America/New_York')).not.toThrow()
  })

  it('rejects ambiguous abbreviations and preserves Mountain daylight time', () => {
    expect(() => assertValidTimeZone('MST')).toThrow()
    expect(assertValidTimeZone('America/Denver')).toBe('America/Denver')
    expect(formatEventTimeForZone('2026-09-18T01:00:00.000Z', 'America/Denver')).toContain('7:00 PM')
    expect(formatEventTimeForZone('2026-09-18T01:00:00.000Z', 'America/Denver')).toMatch(/MDT|Mountain/)
  })
  it('converts picked date and clock through daylight saving and preserves off-grid minutes', () => {
    expect(showLocalTimeToIso('2027-03-07', '19:05', 'America/Denver')).toBe('2027-03-08T02:05:00.000Z')
    expect(showLocalTimeToIso('2027-03-14', '19:05', 'America/Denver')).toBe('2027-03-15T01:05:00.000Z')
    expect(showLocalTimeToIso('2027-03-14', '19:05', 'America/Phoenix')).toBe('2027-03-15T02:05:00.000Z')
    expect(showDateKey('2027-03-15T01:05:00.000Z', 'America/Denver')).toBe('2027-03-14')
  })
})
