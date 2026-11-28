import { NextResponse } from 'next/server'
import { getPaidNicNacContext } from '@/lib/nic-nac/auth'
import { assertCalendarRepWrite, auditCalendarWrite, readCalendarBody, serviceErrorResponse, versionedShowBody } from '@/lib/nic-nac/calendar-manual'
import { markShowDone } from '@/lib/services/calendar'

export async function POST(request: Request) {
  try {
    assertCalendarRepWrite()
    const { repId, supabase } = await getPaidNicNacContext()
    const { eventId, updatedAt } = await readCalendarBody(request, versionedShowBody)
    const result = await markShowDone(supabase, repId, eventId, updatedAt)
    await auditCalendarWrite('mark_show_done', repId, [result.event], updatedAt)
    return NextResponse.json(result)
  } catch (error) {
    return serviceErrorResponse(error)
  }
}
