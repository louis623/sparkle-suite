import { NextResponse } from 'next/server'
import { getPaidNicNacContext } from '@/lib/nic-nac/auth'
import { assertCalendarRepWrite, auditCalendarWrite, editShowBody, readCalendarBody, serviceErrorResponse } from '@/lib/nic-nac/calendar-manual'
import { updateShow } from '@/lib/services/calendar'

export async function PATCH(request: Request) {
  try {
    assertCalendarRepWrite()
    const { repId, supabase } = await getPaidNicNacContext()
    const { eventId, updatedAt, patch, applyToSeries } = await readCalendarBody(request, editShowBody)
    const result = await updateShow(supabase, repId, eventId, {
      ...patch, applyToSeries, expectedUpdatedAt: updatedAt,
    })
    await auditCalendarWrite('update_show', repId, [result.event], updatedAt, {
      applyToSeries, changedFields: Object.keys(patch), updatedCount: result.updatedCount, partial: result.partial,
    })
    return NextResponse.json(result)
  } catch (error) {
    return serviceErrorResponse(error)
  }
}
