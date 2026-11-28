import { NextResponse } from 'next/server'
import { getCompletedShowCount, getUpcomingShowCount, listMyShows, listShowCalendarRange } from '@/lib/services/calendar'
import {
  getPaidNicNacContext,
  AuthError,
} from '@/lib/nic-nac/auth'
import { ServiceError } from '@/lib/services/errors'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const MAX_CALENDAR_SUMMARY_LIMIT = 180
const WHOLE_NUMBER_PATTERN = /^[1-9]\d*$/

function readLimit(url: URL, key: string) {
  const raw = url.searchParams.get(key)
  if (!raw) return undefined
  if (!WHOLE_NUMBER_PATTERN.test(raw)) return null

  const parsed = Number(raw)
  if (!Number.isSafeInteger(parsed) || parsed > MAX_CALENDAR_SUMMARY_LIMIT) {
    return null
  }

  return parsed
}

function limitError(key: string) {
  return `${key} must be a whole number between 1 and ${MAX_CALENDAR_SUMMARY_LIMIT}.`
}

const dayMs = 86_400_000

function readDate(raw: string | null) {
  if (!raw || !/^\d{4}-\d{2}-\d{2}$/.test(raw)) return null
  const date = new Date(raw)
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === raw
    ? date.getTime()
    : null
}

export async function GET(request: Request) {
  try {
    const url = new URL(request.url)
    if (url.searchParams.has('from') || url.searchParams.has('to')) {
      const from = readDate(url.searchParams.get('from'))
      const to = readDate(url.searchParams.get('to'))
      if (from === null || to === null || to <= from || to - from > 42 * dayMs) {
        return NextResponse.json(
          { error: 'Use from and to dates (YYYY-MM-DD) spanning up to 42 days.' },
          { status: 400 },
        )
      }
      const { repId, supabase } = await getPaidNicNacContext()
      const [range, completedAllTime, upcomingCount] = await Promise.all([
        listShowCalendarRange(
          supabase, repId, new Date(from - dayMs).toISOString(), new Date(to + dayMs).toISOString(),
        ),
        getCompletedShowCount(supabase, repId),
        getUpcomingShowCount(supabase, repId),
      ])
      return NextResponse.json({ ...range, completedAllTime, upcomingCount })
    }

    const upcomingLimit = readLimit(url, 'upcoming')
    const historyLimit = readLimit(url, 'history')

    if (upcomingLimit === null) {
      return NextResponse.json(
        { error: limitError('upcoming') },
        { status: 400 },
      )
    }

    if (historyLimit === null) {
      return NextResponse.json(
        { error: limitError('history') },
        { status: 400 },
      )
    }

    const { repId, supabase } = await getPaidNicNacContext()
    const [upcomingResult, recentResult] = await Promise.all([
      listMyShows(supabase, repId, {
        upcoming: true,
        limit: upcomingLimit ?? 8,
      }),
      listMyShows(supabase, repId, {
        upcoming: false,
        pastOnly: true,
        limit: historyLimit ?? 4,
        status: ['completed', 'cancelled'],
      }),
    ])

    return NextResponse.json({
      upcomingEvents: upcomingResult.events,
      recentEvents: recentResult.events,
    })
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: 'unauthenticated' }, { status: 401 })
    }
    if (error instanceof ServiceError) {
      return NextResponse.json(
        { error: error.userMessage, code: error.code },
        { status: error.statusCode },
      )
    }

    throw error
  }
}
