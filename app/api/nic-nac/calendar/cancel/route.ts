import { NextResponse } from 'next/server'
import { getPaidNicNacContext } from '@/lib/nic-nac/auth'
import {
  assertCalendarRepWrite, auditCalendarWrite, calendarUndoReceipt, cancelShowBody, readCalendarBody,
  readCalendarUndo, requireCalendarUndoSecret, serviceErrorResponse, undoShowBody,
} from '@/lib/nic-nac/calendar-manual'
import { cancelShow, cancelShowSeriesFuture, undoShowCancellation } from '@/lib/services/calendar'

export async function POST(request: Request) {
  try {
    assertCalendarRepWrite()
    const { repId, supabase } = await getPaidNicNacContext()
    const { eventId, updatedAt, scope } = await readCalendarBody(request, cancelShowBody)
    const undoSecret = requireCalendarUndoSecret()
    if (scope === 'following') {
      const result = await cancelShowSeriesFuture(supabase, repId, eventId, undefined, updatedAt)
      await auditCalendarWrite('cancel_show_series', repId, result.events, updatedAt, { partial: result.partial })
      return NextResponse.json({
        ...result, undo: calendarUndoReceipt(result.events, 'scheduled', undoSecret),
      })
    }

    const { event, previousStatus } = await cancelShow(supabase, repId, eventId, undefined, updatedAt)
    await auditCalendarWrite('cancel_show', repId, [event], updatedAt)
    return NextResponse.json({ event, undo: calendarUndoReceipt([event], previousStatus ?? 'scheduled', undoSecret) })
  } catch (error) {
    return serviceErrorResponse(error)
  }
}

export async function PATCH(request: Request) {
  try {
    assertCalendarRepWrite()
    const { repId, supabase } = await getPaidNicNacContext()
    const { undo } = await readCalendarBody(request, undoShowBody)
    const { ids, updatedAt, previousStatus } = readCalendarUndo(undo, repId)
    const result = await undoShowCancellation(supabase, repId, ids, updatedAt, previousStatus)
    await auditCalendarWrite('undo_cancel_show', repId, result.events, updatedAt)
    return NextResponse.json(result)
  } catch (error) {
    return serviceErrorResponse(error)
  }
}
