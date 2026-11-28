import { NextResponse } from 'next/server'
import { getPaidNicNacContext } from '@/lib/nic-nac/auth'
import { assertCalendarRepWrite, auditCalendarWrite, createShowBody, readCalendarBody, serviceErrorResponse } from '@/lib/nic-nac/calendar-manual'
import { addShow } from '@/lib/services/calendar'

export async function POST(request: Request) {
  try {
    assertCalendarRepWrite()
    const { repId, supabase } = await getPaidNicNacContext()
    const body = await readCalendarBody(request, createShowBody)
    const result = await addShow(supabase, repId, body)
    if (!result.replayed) await auditCalendarWrite('add_show', repId, result.events)
    return NextResponse.json(result, { status: result.replayed ? 200 : 201 })
  } catch (error) {
    return serviceErrorResponse(error)
  }
}
