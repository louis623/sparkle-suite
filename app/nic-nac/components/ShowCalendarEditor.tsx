'use client'

import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { X } from 'lucide-react'
import {
  findShowOverlap, getRecurringOccurrenceCount,
  MAX_SHOW_DURATION_MINUTES, MAX_SHOW_OCCURRENCES,
} from '@/lib/services/calendar-schedule'
import { getZonedDateTimeParts, showDateKey, showLocalTimeToIso } from '@/lib/services/calendar-timezone'
import type { CalendarEvent, DiscountCode, RecurringShowInput, UpdateShowInput } from '@/lib/services/types'
import { readCalendarRange, writeCalendar } from './show-calendar-client'
import {
  formatCalendarDuration, formatCalendarEventDate, formatCalendarEventEndTime,
  formatCalendarEventTime, formatCalendarRecurrence, getCalendarEventDetailGroups, getCalendarEventStatusLabel, getCalendarEventTitle,
} from './show-calendar-model'
import shared from './DashboardPlaceholder.module.css'
import styles from './ShowCalendarCard.module.css'

export type ShowEditorSelection = { event: CalendarEvent } | { day: string; duplicate?: CalendarEvent }

type ShowDraft = {
  title: string
  platforms: string[]
  day: string
  clock: string
  duration: number
  cadence: '' | RecurringShowInput['cadence']
  repeatEnd: 'count' | RecurringShowInput['duration']
  count: number
  discountCodes: DiscountCode[]
  collections: string[]
  description: string
}

const PLATFORMS = ['TikTok', 'Facebook', 'Instagram', 'YouTube', 'Whatnot', 'Other']
const SHOW_STEPS = ['Name & platform', 'Date & time', 'Length & repeat', 'Extras', 'Review']
const DATE_AND_TIME = 1
const REVIEW = SHOW_STEPS.length - 1
const PHONE_MEDIA = '(max-width: 767px)'
const DURATIONS = Array.from({ length: 55 }, (_, index) => 30 + index * 15)
const START_TIMES = Array.from({ length: 96 }, (_, index) => (
  `${String(Math.floor(index / 4)).padStart(2, '0')}:${String(index % 4 * 15).padStart(2, '0')}`
))
const CADENCE_LABELS = { daily: 'Daily', weekly: 'Weekly', weekday: 'Weekdays' }
const REPEAT_END_LABELS = { count: 'Number of shows', '1_month': '1 month', '3_months': '3 months', ongoing: 'Ongoing' }

function draftKey(repId?: string | null) {
  return repId ? `sparkle-suite:calendar-defaults:${repId}` : null
}

function readDefaults(repId?: string | null) {
  const key = draftKey(repId)
  try {
    if (!key) return {}
    const saved = JSON.parse(window.localStorage.getItem(key) ?? '{}') as Partial<ShowDraft>
    return {
      platforms: Array.isArray(saved.platforms) ? PLATFORMS.filter((platform) => saved.platforms?.includes(platform)) : undefined,
      clock: saved.clock && /^([01]\d|2[0-3]):[0-5]\d$/.test(saved.clock) ? saved.clock : undefined,
      duration: saved.duration && DURATIONS.includes(saved.duration) ? saved.duration : undefined,
    }
  } catch {
    return {}
  }
}

function rememberDefaults(repId: string | null | undefined, draft: ShowDraft) {
  const key = draftKey(repId)
  if (!key) return
  try {
    window.localStorage.setItem(key, JSON.stringify({
      platforms: draft.platforms, clock: draft.clock, duration: draft.duration,
    }))
  } catch {
    // The form still works if browser storage is unavailable.
  }
}

function startDraft(selection: ShowEditorSelection, zone: string, repId?: string | null): ShowDraft {
  const source = 'event' in selection ? selection.event : selection.duplicate
  const defaults = source ? {} : readDefaults(repId)
  const local = source ? getZonedDateTimeParts(new Date(source.eventTime), source.timeZone) : null
  return {
    title: source?.title ?? '',
    platforms: source?.platform.split(/\s*\+\s*/).filter(Boolean) ?? defaults.platforms ?? [],
    day: 'day' in selection ? selection.day : showDateKey(selection.event.eventTime, zone),
    clock: local
      ? `${String(local.hour).padStart(2, '0')}:${String(local.minute).padStart(2, '0')}`
      : defaults.clock ?? '19:00',
    duration: source?.durationMinutes ?? defaults.duration ?? 60,
    cadence: '',
    repeatEnd: '1_month',
    count: 4,
    discountCodes: source?.discountCodes ?? [],
    collections: source?.featuredCollections ?? [],
    description: source?.description ?? '',
  }
}

function setOrClearExtras(draft: ShowDraft) {
  return {
    discountCodes: draft.discountCodes
      .map(({ code, description }) => ({ code: code.trim(), description: description.trim() }))
      .filter(({ code }) => code),
    featuredCollections: draft.collections.map((collection) => collection.trim()).filter(Boolean),
    description: draft.description.trim(),
  }
}

function changedShowFields(initial: ShowDraft, draft: ShowDraft, start: string): UpdateShowInput {
  const changes: UpdateShowInput = {}
  if (initial.title.trim() !== draft.title.trim()) changes.title = draft.title.trim()
  if (initial.platforms.join(' + ') !== draft.platforms.join(' + ')) changes.platform = draft.platforms.join(' + ')
  if (initial.day !== draft.day || initial.clock !== draft.clock) changes.eventTime = start
  if (initial.duration !== draft.duration) changes.durationMinutes = draft.duration
  const before = setOrClearExtras(initial)
  const after = setOrClearExtras(draft)
  if (before.description !== after.description) changes.description = after.description
  if (JSON.stringify(before.discountCodes) !== JSON.stringify(after.discountCodes)) changes.discountCodes = after.discountCodes
  if (JSON.stringify(before.featuredCollections) !== JSON.stringify(after.featuredCollections)) changes.featuredCollections = after.featuredCollections
  return changes
}

function clockLabel(clock: string) {
  const [hour, minute] = clock.split(':').map(Number)
  return `${hour % 12 || 12}:${String(minute).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}`
}

function isoDraftStart(draft: ShowDraft, zone: string) {
  return draft.day && draft.clock ? showLocalTimeToIso(draft.day, draft.clock, zone) : ''
}

type Confirmation = 'reschedule' | 'cancel' | 'skip' | 'following'

export function ShowCalendarEditor({
  selection, zone, repId, readOnly, events, range, onClose, onDuplicate, onChanged, onAskNicNac,
}: {
  selection: ShowEditorSelection
  zone: string
  repId?: string | null
  readOnly: boolean
  events: CalendarEvent[]
  range: { from: string; to: string; complete: boolean }
  onClose: () => void
  onDuplicate: (event: CalendarEvent) => void
  onChanged: (message: string, undo?: string, eventTime?: string) => void
  onAskNicNac?: (prompt: string) => void
}) {
  const event = 'event' in selection ? selection.event : undefined
  const mayEdit = !readOnly && (!event || event.status === 'scheduled' || event.status === 'live')
  const timeZone = event?.timeZone ?? zone
  const [initial] = useState(() => startDraft(selection, timeZone, repId))
  const [draft, setDraft] = useState(initial)
  const [step, setStep] = useState(event ? REVIEW : 0)
  const [editJump, setEditJump] = useState(false)
  const [draftBeforeReschedule, setDraftBeforeReschedule] = useState<ShowDraft | null>(null)
  const [applyToSeries, setApplyToSeries] = useState(false)
  const [pending, setPending] = useState(false)
  const [waitingForChat, setWaitingForChat] = useState(false)
  const [error, setError] = useState('')
  const [duplicateFound, setDuplicateFound] = useState(false)
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null)
  const [alternateRange, setAlternateRange] = useState<{ day: string; events: CalendarEvent[] } | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const sectionHeading = useRef<HTMLHeadingElement>(null)
  const createAttempt = useRef<{ key: string; ids: string[] } | null>(null)
  const busy = useRef(false)
  const headingId = useId()
  const stepId = useId()
  const rescheduled = initial.day !== draft.day || initial.clock !== draft.clock
  const start = event && !rescheduled ? event.eventTime : isoDraftStart(draft, timeZone)
  const occurrence = draft.cadence
    ? {
        cadence: draft.cadence,
        duration: draft.repeatEnd === 'count' ? 'ongoing' as const : draft.repeatEnd,
        ...(draft.repeatEnd === 'count' ? { occurrenceCount: draft.count } : {}),
      }
    : undefined
  const needsOverlapRange = step === REVIEW && mayEdit && Boolean(start) && (
    !range.complete || showDateKey(start, zone) <= range.from || showDateKey(start, zone) >= range.to ||
    showDateKey(new Date(Date.parse(start) + draft.duration * 60_000), zone) >= range.to
  )
  const overlapDay = start ? showDateKey(start, zone) : ''
  const overlap = start && mayEdit ? findShowOverlap(
    alternateRange?.day === overlapDay ? alternateRange.events : events,
    start, draft.duration, event?.id,
  ) : undefined
  const changes = event ? changedShowFields(initial, draft, start) : undefined
  const canSave = mayEdit && (!changes || Object.keys(changes).length > 0)

  useEffect(() => {
    if (!needsOverlapRange || !overlapDay) return
    const controller = new AbortController()
    const dayAfter = new Date(Date.parse(`${overlapDay}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10)
    void readCalendarRange(overlapDay, dayAfter, controller.signal).then(
      (result) => { if (!controller.signal.aborted) setAlternateRange({ day: overlapDay, events: result.events }) },
      () => { /* The overlap heads-up is optional. */ },
    )
    return () => controller.abort()
  }, [needsOverlapRange, overlapDay])

  useEffect(() => {
    if (waitingForChat) return
    const element = dialog.current
    if (!element) return
    const phone = window.matchMedia(PHONE_MEDIA)
    const previousFocus = document.activeElement
    function openForViewport() {
      if (!element) return
      if (element.open) element.close()
      if (phone.matches) element.showModal()
      else element.show()
    }
    openForViewport()
    phone.addEventListener('change', openForViewport)
    return () => {
      phone.removeEventListener('change', openForViewport)
      element.close()
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus({ preventScroll: true })
    }
  }, [waitingForChat])

  useEffect(() => {
    if (!waitingForChat) sectionHeading.current?.focus({ preventScroll: true })
  }, [step, waitingForChat, confirmation])

  function updateDraft(patch: Partial<ShowDraft>) {
    setDraft((value) => ({ ...value, ...patch }))
    setError('')
    setDuplicateFound(false)
  }

  function openStep(index: number, jump = false) {
    setStep(index)
    setEditJump(jump)
    setError('')
    setConfirmation(null)
  }

  function beginReschedule() {
    setDraftBeforeReschedule(draft)
    setDraft(initial)
    openStep(DATE_AND_TIME, true)
  }

  function leaveReschedule() {
    if (!draftBeforeReschedule) return
    setDraft(draftBeforeReschedule)
    setDraftBeforeReschedule(null)
    openStep(REVIEW)
  }

  function checkStep(index: number) {
    if (index === 0 && ((!draft.title.trim() && !event) || !draft.platforms.length)) {
      return 'Enter a show name and select at least one platform.'
    }
    if (index === DATE_AND_TIME && (!start || ((!event || rescheduled) && Date.parse(start) <= Date.now()))) {
      return 'Choose a start date and time in the future.'
    }
    if (index === 2 && occurrence?.occurrenceCount !== undefined &&
      (!Number.isInteger(draft.count) || draft.count < 1 || draft.count > MAX_SHOW_OCCURRENCES)) {
      return 'Enter a repeat count from 1 to 180.'
    }
    return ''
  }

  async function runWrite(action: () => Promise<void>) {
    if (busy.current || readOnly) return
    busy.current = true
    setPending(true)
    setError('')
    try {
      await action()
    } catch (failure) {
      const reason = failure as Error & { code?: string }
      if (reason.code === 'EVENT_DUPLICATE') setDuplicateFound(true)
      setError(reason.message)
    } finally {
      busy.current = false
      setPending(false)
    }
  }

  function saveEdit() {
    if (!event || !changes || !Object.keys(changes).length || !mayEdit) return
    void runWrite(async () => {
      const result = await writeCalendar('edit', {
        eventId: event.id,
        updatedAt: event.updatedAt,
        patch: draftBeforeReschedule ? { eventTime: start } : changes,
        applyToSeries: applyToSeries && !rescheduled,
      }, 'PATCH')
      onChanged(rescheduled ? 'Show rescheduled.' :
        result.partial ? 'This show was saved. Following shows could not be updated.' : 'Show changes saved.',
        undefined, result.event?.eventTime)
    })
  }

  function saveCreate() {
    void runWrite(async () => {
      const payload = {
        title: draft.title.trim(), platform: draft.platforms.join(' + '), eventTime: start,
        timeZone, durationMinutes: draft.duration, ...setOrClearExtras(draft), recurring: occurrence,
      }
      const key = JSON.stringify(payload)
      if (createAttempt.current?.key !== key) {
        createAttempt.current = {
          key,
          ids: Array.from({ length: occurrence ? getRecurringOccurrenceCount(occurrence) : 1 }, () => crypto.randomUUID()),
        }
      }
      const result = await writeCalendar('create', {
        ...payload, eventIds: createAttempt.current.ids, allowDuplicate: duplicateFound,
      })
      rememberDefaults(repId, draft)
      onChanged(occurrence ? 'Series added.' : 'Show added.', undefined, result.events?.[0]?.eventTime)
    })
  }

  function submit(eventSubmit: FormEvent<HTMLFormElement>) {
    eventSubmit.preventDefault()
    if (!mayEdit || busy.current || (draftBeforeReschedule && !rescheduled)) return
    if (step < REVIEW) {
      const validation = checkStep(step)
      if (validation) setError(validation)
      else if (draftBeforeReschedule) {
        openStep(REVIEW, true)
        setConfirmation('reschedule')
      } else openStep(editJump ? REVIEW : step + 1)
      return
    }
    for (let index = 0; index < REVIEW; index++) {
      const validation = checkStep(index)
      if (validation) {
        openStep(index, true)
        setError(validation)
        return
      }
    }
    if (!event) saveCreate()
    else if (rescheduled && confirmation !== 'reschedule') setConfirmation('reschedule')
    else saveEdit()
  }

  function cancel() {
    if (!event || !mayEdit) return
    void runWrite(async () => {
      const result = await writeCalendar('cancel', {
        eventId: event.id, updatedAt: event.updatedAt, scope: confirmation === 'following' ? 'following' : 'one',
      })
      const message = result.partial ? 'This show was cancelled. Following shows could not be cancelled.'
        : confirmation === 'following' ? 'Series cancelled from this show.'
        : confirmation === 'skip' ? 'This show was skipped.' : 'Show cancelled.'
      onChanged(message, result.undo)
    })
  }

  if (waitingForChat) {
    return <div className={styles.toast}><button type="button" onClick={() => setWaitingForChat(false)}>Resume calendar {event ? 'edit' : 'draft'}</button></div>
  }

  const startOptions = START_TIMES.includes(initial.clock) ? START_TIMES : [...START_TIMES, initial.clock].sort()
  const durationOptions = DURATIONS.includes(initial.duration) ? DURATIONS : [...DURATIONS, initial.duration].sort((a, b) => a - b)
  const startLabel = start ? `${formatCalendarEventDate(start, timeZone)} at ${formatCalendarEventTime(start, timeZone)}` : 'Choose a date and time'
  const endLabel = start ? `Ends ${formatCalendarEventEndTime(start, draft.duration, timeZone)}` : ''
  const extras = setOrClearExtras(draft)
  const extrasLabel = [...extras.discountCodes.map(({ code, description }) => description ? `${code} (${description})` : code),
    ...extras.featuredCollections, extras.description].filter(Boolean).join(' · ')
  const reviewRows = [
    { title: 'Show name', value: draft.title || (event ? getCalendarEventTitle(event) : 'Untitled show'), step: 0 },
    { title: 'Where you’re going live', value: draft.platforms.join(' + '), step: 0 },
    { title: 'Date and start', value: startLabel, step: 1 },
    { title: 'How long', value: [formatCalendarDuration(draft.duration), endLabel].filter(Boolean).join(' · '), step: 2 },
    {
      title: 'Repeat',
      value: event ? formatCalendarRecurrence(event)
        : draft.cadence ? `${CADENCE_LABELS[draft.cadence]} · ${draft.repeatEnd === 'count' ? `${draft.count} shows` : REPEAT_END_LABELS[draft.repeatEnd]}`
          : 'Doesn’t repeat',
      step: 2,
    },
    { title: 'Extras', value: extrasLabel || 'None yet', step: 3 },
  ]

  function askNicNac() {
    if (window.matchMedia(PHONE_MEDIA).matches) {
      dialog.current?.close()
      setWaitingForChat(true)
    }
    onAskNicNac?.([
      event ? 'Help me edit this show.' : 'Help me plan this new show.',
      ...reviewRows.filter(({ value }) => value).map(({ title, value, step: rowStep }) => (
        `${title}: ${rowStep === 1 && draft.day ? `${draft.day} at ${clockLabel(draft.clock)}` : value}`
      )),
      `Time zone: ${timeZone}`,
    ].join('\n'))
  }

  return (
    <dialog ref={dialog} aria-labelledby={headingId} className={styles.dialog}
      onCancel={(cancelEvent) => { cancelEvent.preventDefault(); if (!busy.current) onClose() }}
      onKeyDown={(keyEvent) => {
        if (keyEvent.key === 'Escape' && !window.matchMedia(PHONE_MEDIA).matches) {
          keyEvent.stopPropagation()
          if (!busy.current) onClose()
        }
      }}>
      <header className={styles.dialogHeader}>
        <div>
          <p className={styles.eyebrow}>{event ? getCalendarEventStatusLabel(event) : 'New show'}</p>
          <h2 id={headingId}>{event ? getCalendarEventTitle(event) : 'Add a show'}</h2>
          <p>{timeZone}</p>
        </div>
        <button type="button" disabled={pending} aria-label="Close show details" onClick={onClose}><X size={19} aria-hidden="true" /></button>
      </header>
      <form aria-labelledby={headingId} onSubmit={submit}>
        {mayEdit && !draftBeforeReschedule ? (
          <div className={styles.progress}>
            <span id={stepId}>Step {step + 1} of {SHOW_STEPS.length}</span>
            <div className={styles.meter} role="group" aria-labelledby={stepId}>
              {SHOW_STEPS.map((title, index) => index < step ? (
                <button key={title} type="button" data-filled="true" disabled={pending}
                  aria-label={`Edit ${title}`} onClick={() => openStep(index, Boolean(event) || step === REVIEW)} />
              ) : <span key={title} data-filled={index === step} aria-current={index === step ? 'step' : undefined} />)}
            </div>
          </div>
        ) : null}
        <div key={step} className={styles.stepPanel}>
          <h3 tabIndex={-1} ref={sectionHeading}>
            {confirmation === 'reschedule' ? 'Confirm the new time' : confirmation ? 'Confirm cancellation' : SHOW_STEPS[step]}
          </h3>
          {mayEdit && onAskNicNac && !draftBeforeReschedule ? (
            <div className={styles.ask}>
              <span>Want help with your show?</span>
              <button type="button" disabled={pending} onClick={askNicNac}>Ask Nic-Nac</button>
            </div>
          ) : null}
          {error ? <p role="alert" className={styles.warning}>{error}</p> : null}
          {step === 0 ? (
            <div className={styles.fields}>
              <label>Show name
                <input required={!event} value={draft.title} maxLength={120} disabled={pending}
                  onChange={(e) => updateDraft({ title: e.currentTarget.value })} />
              </label>
              <fieldset className={styles.platforms}>
                <legend>Where are you going live?</legend>
                {[...PLATFORMS, ...initial.platforms.filter((item) => !PLATFORMS.includes(item))].map((platform) => (
                  <label key={platform}>
                    <input type="checkbox" checked={draft.platforms.includes(platform)} disabled={pending}
                      onChange={(e) => updateDraft({ platforms: e.currentTarget.checked
                        ? [...draft.platforms, platform] : draft.platforms.filter((item) => item !== platform) })} />
                    <span>{platform}</span>
                  </label>
                ))}
              </fieldset>
            </div>
          ) : null}
          {step === DATE_AND_TIME ? (
            <div className={`${styles.fields} ${styles.twoFields}`}>
              <label>Date
                <input type="date" required value={draft.day} disabled={pending}
                  min={event ? undefined : showDateKey(new Date(), timeZone)}
                  onChange={(e) => updateDraft({ day: e.currentTarget.value })} />
              </label>
              <label>Starts
                <select value={draft.clock} disabled={pending} onChange={(e) => updateDraft({ clock: e.currentTarget.value })}>
                  {startOptions.map((value) => <option key={value} value={value}>{clockLabel(value)}</option>)}
                </select>
              </label>
            </div>
          ) : null}
          {step === 2 ? (
            <div className={styles.fields}>
              <label>How long
                <select value={draft.duration} disabled={pending} onChange={(e) => updateDraft({ duration: Number(e.currentTarget.value) })}>
                  {durationOptions.filter((minutes) => minutes <= MAX_SHOW_DURATION_MINUTES || minutes === initial.duration)
                    .map((minutes) => <option key={minutes} value={minutes}>{formatCalendarDuration(minutes)}</option>)}
                </select>
                <small>{endLabel}</small>
              </label>
              {event ? <p>{formatCalendarRecurrence(event)}</p> : (
                <>
                  <label>Repeat
                    <select value={draft.cadence} disabled={pending}
                      onChange={(e) => updateDraft({ cadence: e.currentTarget.value as ShowDraft['cadence'] })}>
                      <option value="">Doesn’t repeat</option>
                      {Object.entries(CADENCE_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                    </select>
                  </label>
                  {draft.cadence ? (
                    <div className={styles.twoFields}>
                      <label>Repeat for
                        <select value={draft.repeatEnd} disabled={pending}
                          onChange={(e) => updateDraft({ repeatEnd: e.currentTarget.value as ShowDraft['repeatEnd'] })}>
                          {Object.entries(REPEAT_END_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                        </select>
                      </label>
                      {draft.repeatEnd === 'count' ? (
                        <label>Number of shows
                          <input type="number" min={1} max={MAX_SHOW_OCCURRENCES} required value={draft.count || ''}
                            disabled={pending} onChange={(e) => updateDraft({ count: Number(e.currentTarget.value) })} />
                        </label>
                      ) : null}
                    </div>
                  ) : null}
                </>
              )}
            </div>
          ) : null}
          {step === 3 ? (
            <div className={styles.fields}>
              <fieldset>
                <legend>Discount codes (optional)</legend>
                {draft.discountCodes.map((code, index) => (
                  <div className={styles.extraRow} key={index}>
                    <label>Code<input value={code.code} maxLength={40} onChange={(e) => updateDraft({
                      discountCodes: draft.discountCodes.map((item, position) => position === index ? { ...item, code: e.currentTarget.value } : item),
                    })} /></label>
                    <label>Note<input value={code.description} maxLength={140} onChange={(e) => updateDraft({
                      discountCodes: draft.discountCodes.map((item, position) => position === index ? { ...item, description: e.currentTarget.value } : item),
                    })} /></label>
                    <button type="button" aria-label={`Remove discount code ${index + 1}`}
                      onClick={() => updateDraft({ discountCodes: draft.discountCodes.filter((_, position) => index !== position) })}>×</button>
                  </div>
                ))}
                {draft.discountCodes.length < 10 ? (
                  <button type="button" onClick={() => updateDraft({ discountCodes: [...draft.discountCodes, { code: '', description: '' }] })}>+ Add code</button>
                ) : null}
              </fieldset>
              <fieldset>
                <legend>Featured collections (optional)</legend>
                {draft.collections.map((collection, index) => (
                  <div className={styles.extraRow} key={index}>
                    <label>Collection<input value={collection} maxLength={100} onChange={(e) => updateDraft({
                      collections: draft.collections.map((item, position) => position === index ? e.currentTarget.value : item),
                    })} /></label>
                    <button type="button" aria-label={`Remove collection ${index + 1}`}
                      onClick={() => updateDraft({ collections: draft.collections.filter((_, position) => index !== position) })}>×</button>
                  </div>
                ))}
                {draft.collections.length < 10 ? (
                  <button type="button" onClick={() => updateDraft({ collections: [...draft.collections, ''] })}>+ Add collection</button>
                ) : null}
              </fieldset>
              <label>Notes for customers (optional)
                <textarea value={draft.description} maxLength={1000} onChange={(e) => updateDraft({ description: e.currentTarget.value })} />
              </label>
            </div>
          ) : null}
          {step === REVIEW && confirmation === null ? (
            <>
              <dl className={styles.reviewRows}>
                {event && !mayEdit ? getCalendarEventDetailGroups(event).map((detail) => (
                  <div key={detail.label}><dt>{detail.label}</dt><dd>{detail.items?.join(' · ') ?? detail.value}</dd></div>
                )) : reviewRows.map((row) => (
                  <div key={row.title}>
                    <dt>{row.title}</dt><dd>{row.value}</dd>
                    {mayEdit ? <button type="button" disabled={pending} aria-label={`Edit ${row.title.toLowerCase()}`}
                      onClick={() => openStep(row.step, true)}>Edit</button> : null}
                  </div>
                ))}
              </dl>
              <div className={styles.preview}>
                <p className={styles.eyebrow}>Website preview</p>
                <article>
                  <div>{startLabel}</div>
                  <strong>{draft.title || (event ? getCalendarEventTitle(event) : 'Upcoming live reveal')}</strong>
                  <p>{formatCalendarDuration(draft.duration)} · {draft.platforms.join(' + ')}</p>
                  {extras.description ? <p>{extras.description}</p> : null}
                  {extras.discountCodes.length || extras.featuredCollections.length ? (
                    <ul>{[...extras.discountCodes.map(({ code }) => code), ...extras.featuredCollections].map((item, index) => <li key={index}>{item}</li>)}</ul>
                  ) : null}
                </article>
              </div>
              {mayEdit && event?.recurrenceGroupId && !rescheduled ? (
                <fieldset className={styles.scope} disabled={pending}>
                  <legend>Save changes to</legend>
                  <label><input type="radio" name={headingId + '-scope'} checked={!applyToSeries} onChange={() => setApplyToSeries(false)} /> This show only</label>
                  <label><input type="radio" name={headingId + '-scope'} checked={applyToSeries} onChange={() => setApplyToSeries(true)} /> This and all following</label>
                </fieldset>
              ) : null}
            </>
          ) : null}
          {confirmation === 'reschedule' ? (
            <>
              <p>{startLabel} · {endLabel}</p>
              {event?.isRecurring ? <p>Only this show will move.</p> : null}
              <p className={styles.warning}>Customers who already got a reminder will not be told about the new time.</p>
            </>
          ) : null}
          {step === REVIEW && (confirmation === null || confirmation === 'reschedule') && overlap ? (
            <p className={styles.warning} role="status">
              This overlaps {getCalendarEventTitle(overlap)} at {formatCalendarEventTime(overlap.eventTime, timeZone)}. You can still save.
            </p>
          ) : null}
          {confirmation && confirmation !== 'reschedule' ? (
            <p>{confirmation === 'following' ? 'Cancel this show and all following shows in the series?' :
              confirmation === 'skip' ? 'Skip this show and leave the rest of the series scheduled?' : 'Cancel this show?'}</p>
          ) : null}
        </div>
        {confirmation ? (
          <div className={styles.editorNav}>
            <button type="button" disabled={pending} onClick={() => openStep(draftBeforeReschedule ? DATE_AND_TIME : REVIEW, Boolean(draftBeforeReschedule))}>Back</button>
            <button type="button" className={shared.siteSettingsSaveButton} disabled={pending}
              onClick={confirmation === 'reschedule' ? saveEdit : cancel}>
              {pending ? 'Saving…' : confirmation === 'reschedule' ? 'Save new time' : confirmation === 'skip' ? 'Skip show' : 'Cancel show'}
            </button>
          </div>
        ) : (
          <>
            {event && step === REVIEW && !readOnly ? (
              <div className={styles.rowActions}>
                {mayEdit ? (
                  <>
                    <button type="button" disabled={pending} onClick={beginReschedule}>Reschedule</button>
                    <button type="button" disabled={pending} onClick={() => setConfirmation('cancel')}>Cancel show</button>
                  </>
                ) : null}
                {mayEdit && event.recurrenceGroupId && event.status === 'scheduled' ? (
                  <>
                    <button type="button" disabled={pending} onClick={() => setConfirmation('skip')}>Skip just this night</button>
                    <button type="button" disabled={pending} onClick={() => setConfirmation('following')}>End the series here</button>
                  </>
                ) : null}
                <button type="button" disabled={pending} onClick={() => onDuplicate(event)}>Duplicate show</button>
              </div>
            ) : null}
            {mayEdit ? (
              <div className={styles.editorNav}>
                {step > 0 && (!event || step < REVIEW) ? (
                  <button type="button" disabled={pending}
                    onClick={draftBeforeReschedule ? leaveReschedule : () => openStep(editJump ? REVIEW : step - 1)}>Back</button>
                ) : null}
                {step === 3 && !event ? (
                  <button type="button" onClick={() => { updateDraft({ discountCodes: [], collections: [], description: '' }); openStep(REVIEW) }}>Skip extras</button>
                ) : null}
                <button type="submit" className={shared.siteSettingsSaveButton}
                  disabled={pending || (step === REVIEW && !canSave) || (Boolean(draftBeforeReschedule) && !rescheduled)}>
                  {pending ? 'Saving…' : step < REVIEW ? (editJump && !draftBeforeReschedule ? 'Return to review' : 'Continue') :
                    event ? 'Save changes' : duplicateFound ? 'Add anyway' : 'Add show'}
                </button>
              </div>
            ) : null}
          </>
        )}
      </form>
    </dialog>
  )
}
