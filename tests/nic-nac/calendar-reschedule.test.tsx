// @vitest-environment jsdom
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { ShowCalendarEditor } from '@/app/nic-nac/components/ShowCalendarEditor'
import type { CalendarEvent } from '@/lib/services/types'

it('reschedules a single recurring show through the existing confirmation and versioned edit', async () => {
  const event: CalendarEvent = {
    id: 'show-1', repId: 'rep-1', title: 'Pink Party', platform: 'TikTok',
    eventTime: '2099-01-15T19:00:00Z', timeZone: 'UTC', durationMinutes: 90,
    description: 'Bring a friend', discountCodes: [{ code: 'PINK', description: 'Pink party' }],
    featuredCollections: ['Rings'], isRecurring: true, recurrenceGroupId: 'series-1',
    recurrenceRule: 'FREQ=WEEKLY', status: 'scheduled',
    createdAt: '2099-01-01T15:00:00Z', updatedAt: '2099-01-01T15:01:00Z',
  }
  const newTime = '2099-01-15T20:00:00.000Z'
  const fetch = vi.fn().mockResolvedValue(Response.json({ event: { ...event, eventTime: newTime } }))
  const onChanged = vi.fn()
  vi.stubGlobal('React', React)
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('fetch', fetch)
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
  Object.defineProperties(HTMLDialogElement.prototype, {
    show: { configurable: true, value(this: HTMLDialogElement) { this.open = true } },
    close: { configurable: true, value(this: HTMLDialogElement) { this.open = false } },
  })
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  const button = (label: string) => {
    const match = [...host.querySelectorAll('button')].find((item) => item.textContent === label)
    expect(match).toBeDefined()
    return match!
  }
  const click = (label: string) => act(async () => { button(label).click() })

  try {
    await act(async () => {
      root.render(<ShowCalendarEditor selection={{ event }} zone="UTC" readOnly={false} events={[event]}
        range={{ from: '2099-01-01', to: '2099-02-01', complete: true }}
        onClose={vi.fn()} onDuplicate={vi.fn()} onChanged={onChanged} />)
    })

    expect(button('Reschedule').nextElementSibling).toBe(button('Cancel show'))
    await click('Reschedule')
    expect(document.activeElement?.textContent).toBe('Date & time')
    expect(host.querySelector('input[type=date]')?.getAttribute('value')).toBe('2099-01-15')
    expect(button('Continue').disabled).toBe(true)
    await act(async () => {
      const start = host.querySelector('select')!
      start.value = '20:00'
      start.dispatchEvent(new Event('change', { bubbles: true }))
    })
    await click('Continue')
    expect(document.activeElement?.textContent).toBe('Confirm the new time')
    expect(host.textContent).toContain('Only this show will move.')
    expect(fetch).not.toHaveBeenCalled()
    await click('Save new time')

    expect(fetch).toHaveBeenCalledOnce()
    const [[url, request]] = fetch.mock.calls
    expect(url).toBe('/api/nic-nac/calendar/edit')
    expect(request.method).toBe('PATCH')
    expect(JSON.parse(request.body)).toEqual({
      eventId: event.id, updatedAt: event.updatedAt, patch: { eventTime: newTime }, applyToSeries: false,
    })
    expect(onChanged).toHaveBeenCalledWith('Show rescheduled.', undefined, newTime)
  } finally {
    await act(async () => { root.unmount() })
    host.remove()
    Reflect.deleteProperty(HTMLDialogElement.prototype, 'show')
    Reflect.deleteProperty(HTMLDialogElement.prototype, 'close')
    vi.unstubAllGlobals()
  }
})
