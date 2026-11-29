'use client'

import { useEffect, useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { DEFAULT_REP_TIME_ZONE, showDateKey, US_REP_TIME_ZONES, US_REP_TIME_ZONE_LABELS } from '@/lib/services/calendar-timezone'
import type { CalendarEvent } from '@/lib/services/types'
import { NIC_NAC_WORKSPACE_REFRESH_EVENT } from '@/lib/nic-nac/workspace-refresh-events'
import { readCalendarRange, writeCalendar, type MonthPayload } from './show-calendar-client'
import type { CalendarState } from './DashboardPlaceholder'
import { ShowCalendarEditor, type ShowEditorSelection } from './ShowCalendarEditor'
import {
  buildShowCalendarCells, CALENDAR_STATUS_LABELS, formatCalendarEventTime,
  getCalendarEventTitle, getCalendarEventTone, getShowCalendarMetrics, WEEKDAY_LABELS,
} from './show-calendar-model'
import shared from './DashboardPlaceholder.module.css'
import styles from './ShowCalendarCard.module.css'


type MonthResponse = { month: string; data: MonthPayload } | { month: string; error: true }
type CalendarToast = { message: string; undo?: string }

const EMPTY_EVENTS: CalendarEvent[] = []

function shiftMonth(month: string, delta: number) {
  const date = new Date(`${month}-01T12:00:00Z`)
  date.setUTCMonth(date.getUTCMonth() + delta)
  return date.toISOString().slice(0, 7)
}

function formatDay(day: string) {
  return new Date(`${day}T12:00:00Z`).toLocaleDateString('en-US', {
    weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC',
  })
}

export function ShowCalendarCard({
  state, referenceDate, repTimeZone, repId, readOnly = false, reviewMode = false,
  onRepTimeZoneChange, onAskNicNac,
}: {
  state: CalendarState
  referenceDate?: Date
  repTimeZone?: string | null
  repId?: string | null
  readOnly?: boolean
  reviewMode?: boolean
  onRepTimeZoneChange?: (timeZone: string) => void
  onAskNicNac?: (prompt: string) => void
}) {
  const zone = repTimeZone || DEFAULT_REP_TIME_ZONE
  const now = referenceDate ?? new Date()
  const today = showDateKey(now, zone)
  const [browsedMonth, setBrowsedMonth] = useState<string | null>(null)
  const month = browsedMonth ?? today.slice(0, 7)
  const [monthResponse, setMonthResponse] = useState<MonthResponse | null>(null)
  const [revision, setRevision] = useState(0)
  const [view, setView] = useState<'month' | 'list'>('month')
  const [daySelection, setDaySelection] = useState<string | null>(null)
  const [editor, setEditor] = useState<ShowEditorSelection | null>(null)
  const [toast, setToast] = useState<CalendarToast | null>(null)
  const [undoing, setUndoing] = useState(false)
  const [changingZone, setChangingZone] = useState(false)
  const [timeZoneError, setTimeZoneError] = useState('')
  const [savingTimeZone, setSavingTimeZone] = useState(false)
  const from = `${month}-01`
  const to = `${shiftMonth(month, 1)}-01`
  const selectedDay = daySelection ?? (today.startsWith(month) ? today : from)

  useEffect(() => {
    if (reviewMode || referenceDate) return
    const controller = new AbortController()
    void readCalendarRange(from, to, controller.signal).then(
      (data) => { if (!controller.signal.aborted) setMonthResponse({ month, data }) },
      () => { if (!controller.signal.aborted) setMonthResponse({ month, error: true }) },
    )
    return () => controller.abort()
  }, [from, month, referenceDate, reviewMode, revision, to])

  useEffect(() => {
    function refresh(event: Event) {
      const detail = (event as CustomEvent<{ topic?: string; topics?: string[] }>).detail
      if (detail?.topic === 'calendar' || detail?.topics?.includes('calendar')) {
        setRevision((value) => value + 1)
      }
    }
    window.addEventListener(NIC_NAC_WORKSPACE_REFRESH_EVENT, refresh)
    return () => window.removeEventListener(NIC_NAC_WORKSPACE_REFRESH_EVENT, refresh)
  }, [])

  const response = monthResponse?.month === month ? monthResponse : null
  const monthData = response && 'data' in response ? response.data : null
  const fixtureEvents = useMemo(
    () => referenceDate || reviewMode
      ? [...(state.summary?.upcomingEvents ?? []), ...(state.summary?.recentEvents ?? [])]
      : EMPTY_EVENTS,
    [referenceDate, reviewMode, state.summary],
  )
  const events = monthData?.events ?? fixtureEvents
  const truncated = monthData?.truncated ?? false
  const monthAnchor = new Date(`${from}T12:00:00Z`)
  const monthLabel = monthAnchor.toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })
  const cells = buildShowCalendarCells(events, monthAnchor, zone, now)
  const metrics = getShowCalendarMetrics(events, month, zone)
  const isUpcoming = (event: CalendarEvent) => event.status === 'scheduled' && Date.parse(event.eventTime) > now.getTime()
  const nextShow = state.summary?.upcomingEvents.find(isUpcoming)
  const upcomingCount = referenceDate || reviewMode
    ? fixtureEvents.filter(isUpcoming).length
    : monthResponse && 'data' in monthResponse ? monthResponse.data.upcomingCount : null
  const loading = !response && !referenceDate && !reviewMode
  const completedAllTime = monthData?.completedAllTime ?? (
    referenceDate || reviewMode ? fixtureEvents.filter((event) => event.status === 'completed').length : null
  )

  async function saveRepTimeZone(timeZone: string) {
    if (readOnly || timeZone === zone) return
    setSavingTimeZone(true)
    setTimeZoneError('')
    try {
      const reply = await fetch('/api/nic-nac/time-zone', {
        method: 'PATCH', credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ timeZone }),
      })
      if (!reply.ok) throw new Error()
      const payload = await reply.json() as { timeZone: string }
      onRepTimeZoneChange?.(payload.timeZone)
      setChangingZone(false)
    } catch {
      setTimeZoneError('Unable to change your time zone. Try again.')
    } finally {
      setSavingTimeZone(false)
    }
  }

  function openNew(day: string) {
    if (!readOnly) setEditor({ day })
  }

  function openEvent(event: CalendarEvent) {
    setEditor({ event })
  }

  function showChanged(message: string, undo?: string, eventTime?: string) {
    if (eventTime) {
      const date = showDateKey(eventTime, zone)
      setBrowsedMonth(date.slice(0, 7))
      setDaySelection(date)
    }
    setToast({ message, undo })
    setEditor(null)
    window.dispatchEvent(new CustomEvent(NIC_NAC_WORKSPACE_REFRESH_EVENT, { detail: { topic: 'calendar' } }))
  }

  async function undoCancellation() {
    if (!toast?.undo || undoing || readOnly) return
    setUndoing(true)
    try {
      const result = await writeCalendar('cancel', { undo: toast.undo }, 'PATCH')
      showChanged(result.partial ? 'Some shows were restored. Other shows had already changed.' : 'Cancellation undone.')
    } catch (error) {
      setToast({ message: (error as Error).message })
    } finally {
      setUndoing(false)
    }
  }

  function eventButton(event: CalendarEvent, list = false) {
    const tone = getCalendarEventTone(event, now.getTime())
    const status = CALENDAR_STATUS_LABELS[tone]
    return (
      <button key={event.id} type="button" className={styles.event} data-tone={tone}
        aria-label={`${getCalendarEventTitle(event)}, ${status}, ${formatCalendarEventTime(event.eventTime, zone)}`}
        onClick={() => openEvent(event)}>
        <time dateTime={event.eventTime}>{formatCalendarEventTime(event.eventTime, zone)}</time>
        <span>{getCalendarEventTitle(event)}</span>
        {list || tone === 'past' ? <small>{status}</small> : null}
      </button>
    )
  }

  const selectedCell = cells.find((cell) => cell.isoDate === selectedDay)
  const cellsWithEvents = cells.filter((cell) => cell.isCurrentMonth && cell.events.length)

  return (
    <section className={styles.calendar} aria-labelledby="show-calendar-heading">
      <div className={shared.myWebsiteHeader}>
        <div className={styles.hero}>
          <div>
            <p className={shared.myWebsiteKicker}>Calendar</p>
            <h1 className={shared.myWebsiteTitle} id="show-calendar-heading">Your show calendar</h1>
            <p>{readOnly ? 'You can view shows in this read-only session.' : 'Add a show from any day or open a show to make changes.'}</p>
          </div>
          <div className={styles.heroActions}>
            <button type="button" className={shared.siteSettingsPreviewButton} disabled={readOnly} onClick={() => openNew(today)}>
              <Plus size={16} aria-hidden="true" /> Add show
            </button>
            <div className={styles.zone}>
              <span>{US_REP_TIME_ZONE_LABELS[zone as keyof typeof US_REP_TIME_ZONE_LABELS] ?? zone}</span>
              <button type="button" disabled={readOnly} aria-expanded={changingZone} onClick={() => setChangingZone(!changingZone)}>Change<span className={shared.srOnly}> time zone</span></button>
            </div>
            {changingZone ? (
              <label>
                <span className={shared.srOnly}>My show time zone</span>
                <select value={zone} disabled={savingTimeZone} onChange={(event) => void saveRepTimeZone(event.currentTarget.value)}>
                  {!US_REP_TIME_ZONES.some((item) => item === zone) ? <option value={zone}>{zone}</option> : null}
                  {US_REP_TIME_ZONES.map((item) => <option key={item} value={item}>{US_REP_TIME_ZONE_LABELS[item]}</option>)}
                </select>
              </label>
            ) : null}
            {timeZoneError ? <span role="alert">{timeZoneError}</span> : null}
          </div>
        </div>
      </div>
      {nextShow ? (
        <div className={styles.next}>
          <span className={styles.nextDate}>{showDateKey(nextShow.eventTime, zone).slice(-2)}</span>
          <div><small>Next show</small><strong>{getCalendarEventTitle(nextShow)}</strong></div>
          <span>{formatDay(showDateKey(nextShow.eventTime, zone))} · {formatCalendarEventTime(nextShow.eventTime, zone)} · {nextShow.platform}</span>
          <button type="button" onClick={() => openEvent(nextShow)}>Open</button>
        </div>
      ) : null}
      <dl className={styles.metrics} aria-label={`Show counts for ${monthLabel} and all time`}>
        <div><dt>Upcoming</dt><dd>{upcomingCount ?? '–'}</dd></div>
        {[
          ['This month', metrics.thisMonthCount],
          ['Recurring', metrics.recurringCount],
          ['Cancelled', metrics.cancelledCount],
          ['Completed', metrics.completedCount],
        ].map(([label, value]) => (
          <div key={label}><dt>{label}</dt><dd>{loading || response && 'error' in response ? '–' : `${value}${truncated ? '+' : ''}`}</dd></div>
        ))}
        <div><dt>Completed all-time</dt><dd>{completedAllTime ?? '–'}</dd></div>
      </dl>
      <div className={styles.board} aria-busy={loading}>
        <div className={styles.toolbar}>
          <h2>{monthLabel}</h2>
          <div className={styles.segment} role="group" aria-label="Calendar month navigation">
            <button type="button" aria-label="Previous month" onClick={() => { setBrowsedMonth(shiftMonth(month, -1)); setDaySelection(null) }}><ChevronLeft size={17} aria-hidden="true" /></button>
            <button type="button" aria-label="Current month" onClick={() => { setBrowsedMonth(null); setDaySelection(null) }}>Today</button>
            <button type="button" aria-label="Next month" onClick={() => { setBrowsedMonth(shiftMonth(month, 1)); setDaySelection(null) }}><ChevronRight size={17} aria-hidden="true" /></button>
          </div>
          <div className={styles.segment} role="group" aria-label="Calendar view">
            <button type="button" aria-pressed={view === 'month'} onClick={() => setView('month')}>Month</button>
            <button type="button" aria-pressed={view === 'list'} onClick={() => setView('list')}>List</button>
          </div>
        </div>
        <ul className={styles.legend} aria-label="Show statuses">
          {Object.entries(CALENDAR_STATUS_LABELS).map(([tone, label]) => (
            <li key={tone}><span className={styles.dot} data-tone={tone} aria-hidden="true" />{label}</li>
          ))}
        </ul>
        {loading ? <p className={styles.notice} role="status">Loading shows…</p> : null}
        {response && 'error' in response ? (
          <p className={styles.notice} role="alert">Unable to load this month. <button type="button" onClick={() => setRevision(revision + 1)}>Retry</button></p>
        ) : null}
        {truncated ? <p className={styles.notice} role="status">Some shows could not be displayed. Counts are minimums for this month.</p> : null}
        {view === 'month' ? (
          <>
            <div className={styles.grid}>
              {WEEKDAY_LABELS.map((day) => <span key={day} className={styles.weekday}>{day}</span>)}
              {cells.map((cell) => (
                <div key={cell.isoDate} className={styles.cell} data-outside={!cell.isCurrentMonth} data-today={cell.isToday}>
                  <span className={styles.dayNumber}>{cell.dayNumber}</span>
                  {!readOnly ? (
                    <button type="button" className={styles.addDay} data-empty={cell.events.length === 0}
                      onClick={() => openNew(cell.isoDate)} aria-label={`Add show on ${formatDay(cell.isoDate)}`}>
                      <Plus size={15} aria-hidden="true" />
                    </button>
                  ) : null}
                  <div className={styles.cellEvents}>{cell.events.map((event) => eventButton(event))}</div>
                  <button type="button" className={styles.mobileDay} aria-pressed={cell.isoDate === selectedDay}
                    aria-label={`${formatDay(cell.isoDate)}, ${cell.events.length} shows`}
                    onClick={() => {
                      if (cell.isCurrentMonth && cell.events.length === 0 && !readOnly && !loading) openNew(cell.isoDate)
                      setDaySelection(cell.isoDate)
                    }}>
                    {cell.dayNumber}
                    <span className={styles.dots} aria-hidden="true">
                      {[...new Set(cell.events.map((event) => getCalendarEventTone(event, now.getTime())))].map((tone) => (
                        <span key={tone} className={styles.dot} data-tone={tone} />
                      ))}
                    </span>
                  </button>
                </div>
              ))}
            </div>
            <div className={styles.dayList}>
              <div className={styles.dayListHeading}>
                <h3>{formatDay(selectedDay)}</h3>
                <button type="button" disabled={readOnly} onClick={() => openNew(selectedDay)}>Add show</button>
              </div>
              {selectedCell?.events.length ? selectedCell.events.map((event) => eventButton(event, true)) : <p>No shows this day.</p>}
            </div>
          </>
        ) : (
          <div className={styles.monthList}>
            {cellsWithEvents.map((cell) => (
              <section key={cell.isoDate}>
                <h3>{formatDay(cell.isoDate)}</h3>
                {cell.events.map((event) => eventButton(event, true))}
              </section>
            ))}
            {!cellsWithEvents.length && !loading && !(response && 'error' in response) ? <p>No shows this month.</p> : null}
          </div>
        )}
      </div>
      {editor ? (
        <ShowCalendarEditor selection={editor} readOnly={readOnly} repId={repId} zone={zone}
          events={events} range={{ from, to, complete: !loading && Boolean(monthData) && !truncated }}
          onClose={() => setEditor(null)} onChanged={showChanged} onAskNicNac={onAskNicNac}
          onDuplicate={(event) => {
            const dayAfter = new Date(Date.parse(`${showDateKey(event.eventTime, zone)}T00:00:00Z`) + 86_400_000)
              .toISOString().slice(0, 10)
            setEditor({ day: dayAfter < today ? today : dayAfter, duplicate: event })
          }}
          key={'event' in editor ? editor.event.id : `${editor.day}-${editor.duplicate?.id ?? 'new'}`} />
      ) : null}
      <div className={toast ? styles.toast : shared.visuallyHidden}>
        <span role="status">{toast?.message}</span>
        {toast?.undo ? <button type="button" disabled={undoing || readOnly} onClick={() => void undoCancellation()}>Undo</button> : null}
        {toast ? <button type="button" aria-label="Dismiss calendar message" onClick={() => setToast(null)}>×</button> : null}
      </div>
    </section>
  )
}
