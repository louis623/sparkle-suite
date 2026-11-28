import 'server-only'
import { createHmac, timingSafeEqual } from 'node:crypto'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { AuthError } from '@/lib/nic-nac/auth'
import { writeTradeActionAudit } from '@/lib/nic-nac/audit'
import { getOperatorSupportRequestContext } from '@/lib/operator-support/request-context'
import { MAX_SHOW_DURATION_MINUTES, MAX_SHOW_OCCURRENCES } from '@/lib/services/calendar-schedule'
import { ServiceError } from '@/lib/services/errors'
import type { CalendarEvent } from '@/lib/services/types'

const eventId = z.uuid()
const version = z.iso.datetime({ offset: true })
const fields = z.object({
  title: z.string().trim().max(120),
  platform: z.string().trim().min(1).max(120),
  eventTime: z.iso.datetime({ offset: true }),
  timeZone: z.string().trim().min(1).max(80),
  durationMinutes: z.number().int().min(1).max(MAX_SHOW_DURATION_MINUTES),
  description: z.string().trim().max(1000),
  discountCodes: z.array(z.object({
    code: z.string().trim().min(1).max(40),
    description: z.string().trim().max(140),
  }).strict()).max(10),
  featuredCollections: z.array(z.string().trim().min(1).max(100)).max(10),
}).strict()

export const createShowBody = fields.extend({
  title: fields.shape.title.min(1),
  description: fields.shape.description.optional(),
  discountCodes: fields.shape.discountCodes.optional(),
  featuredCollections: fields.shape.featuredCollections.optional(),
  eventIds: z.array(eventId).min(1).max(MAX_SHOW_OCCURRENCES),
  allowDuplicate: z.boolean().optional(),
  recurring: z.object({
    cadence: z.enum(['daily', 'weekly', 'weekday']),
    duration: z.enum(['1_month', '3_months', 'ongoing']),
    occurrenceCount: z.number().int().min(1).max(MAX_SHOW_OCCURRENCES).optional(),
  }).strict().optional(),
})

export const versionedShowBody = z.object({ eventId, updatedAt: version }).strict()
export const editShowBody = versionedShowBody.extend({
  applyToSeries: z.boolean().optional(),
  patch: fields.partial(),
})
export const cancelShowBody = versionedShowBody.extend({
  scope: z.enum(['one', 'following']).optional(),
})
export const undoShowBody = z.object({ undo: z.string().min(1).max(12_000) }).strict()

export function assertCalendarRepWrite() {
  if (getOperatorSupportRequestContext()) {
    throw new ServiceError({
      code: 'SUPPORT_WRITE_FORBIDDEN',
      message: 'Calendar changes are unavailable during support access.',
      statusCode: 403,
    })
  }
}

export async function readCalendarBody<T>(request: Request, schema: z.ZodType<T>) {
  // Bound the request before parsing, including requests without a Content-Length.
  const reader = request.body?.getReader()
  if (!reader) throw new SyntaxError('Missing calendar request body')
  const decoder = new TextDecoder()
  let length = 0
  let text = ''
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    length += value.byteLength
    if (length > 16_384) {
      await reader.cancel()
      throw new ServiceError({
        code: 'CALENDAR_BODY_TOO_LARGE',
        message: 'The calendar request is too large.',
        statusCode: 413,
      })
    }
    text += decoder.decode(value, { stream: true })
  }
  return schema.parse(JSON.parse(text + decoder.decode()))
}

export function serviceErrorResponse(error: unknown) {
  if (error instanceof AuthError) {
    return NextResponse.json({ error: 'unauthenticated' }, { status: 401 })
  }
  if (error instanceof ServiceError) {
    return NextResponse.json({ error: error.userMessage, code: error.code }, { status: error.statusCode })
  }
  if (error instanceof z.ZodError || error instanceof SyntaxError) {
    return NextResponse.json({ error: 'Check the show details and try again.' }, { status: 400 })
  }
  console.error('[calendar] manual write failed')
  return NextResponse.json({ error: 'Unable to save the calendar change. Try again.' }, { status: 500 })
}

export async function auditCalendarWrite(
  action: string,
  repId: string,
  events: CalendarEvent[],
  updatedAt?: string,
  details?: Record<string, unknown>,
) {
  await writeTradeActionAudit({
    actionType: action,
    repId,
    beforeState: { updatedAt },
    afterState: { events: events.map(({ id, status, updatedAt: version }) => ({ id, status, version })) },
    details: { source: 'workspace_calendar', eventIds: events.map(({ id }) => id), ...details },
  })
}

const undoPayload = z.object({
  repId: z.string(),
  ids: z.array(eventId).min(1).max(MAX_SHOW_OCCURRENCES),
  updatedAt: version,
  previousStatus: z.enum(['scheduled', 'live']),
})

export function requireCalendarUndoSecret() {
  const secret = process.env.CALENDAR_UNDO_SECRET
  if (!secret?.trim()) {
    throw new ServiceError({
      code: 'CALENDAR_UNDO_UNAVAILABLE',
      message: 'Calendar cancellation and Undo are temporarily unavailable.',
      statusCode: 503,
    })
  }
  return secret
}

function signUndo(payload: string, secret: string) {
  return createHmac('sha256', secret)
    .update('calendar-cancel-undo:')
    .update(payload)
    .digest()
}

export function calendarUndoReceipt(events: CalendarEvent[], previousStatus: 'scheduled' | 'live', secret: string) {
  const [anchor] = events
  const payload = Buffer.from(JSON.stringify({
    repId: anchor.repId,
    ids: events.map(({ id }) => id),
    updatedAt: anchor.updatedAt,
    previousStatus,
  })).toString('base64url')
  return `${payload}.${signUndo(payload, secret).toString('base64url')}`
}

export function readCalendarUndo(receipt: string, repId: string) {
  const [payload, encodedSignature, extra] = receipt.split('.')
  const signature = Buffer.from(encodedSignature ?? '', 'base64url')
  const expected = signUndo(payload, requireCalendarUndoSecret())
  const invalid = () => new ServiceError({
    code: 'CALENDAR_UNDO_EXPIRED',
    message: 'This cancellation can no longer be undone from the toast.',
    statusCode: 409,
  })
  if (extra !== undefined || signature.length !== expected.length || !timingSafeEqual(signature, expected)) {
    throw invalid()
  }
  const data = undoPayload.parse(JSON.parse(Buffer.from(payload, 'base64url').toString()))
  if (data.repId !== repId || Date.now() - Date.parse(data.updatedAt) > 10 * 60_000) throw invalid()
  return data
}
