import { timingSafeEqual } from 'node:crypto'
import { createAdminClient } from '@/lib/supabase/admin'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const smokeSupabaseUrl = 'https://pukemqiwlyqmyytxkdmo.supabase.co'
const smokeProjectId = 'prj_VTY0rpz2O3VBJqJv69iBz8tzLexQ'
const liveSupabaseUrl = 'https://bqhzfkgkjyuhlsozpylf.supabase.co'
const liveProjectId = 'prj_zCKmYDx1Sbs9hA1Lokzdv9Qm0TM3'
const liveOrigin = 'https://www.yoursparklesuite.com'
const eligibleSubscriptionStatuses = ['active', 'trialing'] as const
const pageSize = 500
const headers = { 'cache-control': 'no-store' }
const finderIdPattern = /^[-_a-zA-Z0-9]+$/
const finderEmailPattern = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

function trimRosterField(value: unknown) {
  return typeof value === 'string' ? value.trim() : ''
}

function rosterEnvironment(request: Request) {
  const { VERCEL_ENV, VERCEL_PROJECT_ID } = process.env
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  if (VERCEL_ENV === 'preview' && VERCEL_PROJECT_ID === smokeProjectId &&
      supabaseUrl === smokeSupabaseUrl) {
    return 'smoke'
  }
  if (VERCEL_ENV === 'production' && VERCEL_PROJECT_ID === liveProjectId &&
      supabaseUrl === liveSupabaseUrl && new URL(request.url).origin === liveOrigin) {
    return 'live'
  }
  return null
}

export async function GET(request: Request) {
  const token = process.env.SPARKLE_FINDER_TO_SUITE_ROSTER_TOKEN?.trim()
  const environment = rosterEnvironment(request)
  if (!token || !environment) {
    return Response.json({ error: 'Roster is unavailable.' }, { status: 503, headers })
  }

  const supplied = Buffer.from(request.headers.get('authorization') ?? '')
  const expected = Buffer.from(`Bearer ${token}`)
  if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) {
    return Response.json({ error: 'Unauthorized.' }, { status: 401, headers })
  }

  try {
    const supabase = createAdminClient()
    const candidates = []
    const skipped: Array<{ id: string | null; reason: string }> = []
    const idCounts = new Map<string, number>()
    const emailCounts = new Map<string, number>()

    let offset = 0
    let expectedCount: number | null = null

    do {
      const { data, error, count } = await supabase
        .from('reps')
        .select(
          'id, email, display_name, business_name, public_site_slug, profile_photo_url, subscriptions!inner(status)',
          { count: 'exact' },
        )
        .eq('status', 'active')
        .eq('account_classification', 'customer')
        .in('subscriptions.status', eligibleSubscriptionStatuses)
        .order('id')
        .range(offset, offset + pageSize - 1)
      if (error || !data || count === null || (expectedCount !== null && count !== expectedCount) ||
          (data.length === 0 && offset < count) || offset + data.length > count) {
        throw new Error('Roster read failed.')
      }
      expectedCount = count
      offset += data.length

      for (const rep of data) {
        const id = typeof rep.id === 'string' && finderIdPattern.test(rep.id) ? rep.id : null
        const email = trimRosterField(rep.email).toLowerCase()
        const validEmail = finderEmailPattern.test(email)
        if (id) idCounts.set(id, (idCounts.get(id) ?? 0) + 1)
        if (validEmail) emailCounts.set(email, (emailCounts.get(email) ?? 0) + 1)

        const displayName = trimRosterField(rep.display_name)
        const businessName = trimRosterField(rep.business_name)
        const slug = trimRosterField(rep.public_site_slug)
        // PostgREST embeds a unique relation as an object and a to-many relation as an array.
        const subscriptions: Array<{ status: string }> = Array.isArray(rep.subscriptions)
          ? rep.subscriptions
          : [rep.subscriptions]
        const subscriptionStatus = eligibleSubscriptionStatuses.find((status) =>
          subscriptions.some((subscription) => subscription?.status === status),
        )
        if (!id || !validEmail || !displayName || !businessName || !slug || !subscriptionStatus) {
          let reason = 'invalid_subscription_status'
          if (!id) reason = 'invalid_id'
          else if (!validEmail) reason = 'invalid_email'
          else if (!displayName) reason = 'missing_display_name'
          else if (!businessName) reason = 'missing_business_name'
          else if (!slug) reason = 'missing_public_site_slug'
          skipped.push({ id, reason })
          continue
        }

        candidates.push({
          id,
          email,
          display_name: displayName,
          business_name: businessName,
          public_site_slug: slug,
          status: 'active',
          account_classification: 'customer',
          subscription_status: subscriptionStatus,
          avatarUrl: trimRosterField(rep.profile_photo_url) || null,
        })
      }
    } while (offset < expectedCount)

    const reps = []
    for (const rep of candidates) {
      // An ambiguous login must never be assigned to an arbitrary rep.
      if (idCounts.get(rep.id) !== 1 || emailCounts.get(rep.email) !== 1) {
        skipped.push({ id: rep.id, reason: 'duplicate_identity' })
        continue
      }
      reps.push(rep)
    }
    if (reps.length === 0) throw new Error('No valid roster reps.')

    return Response.json(
      { environment, generated_at: new Date().toISOString(), count: reps.length, reps, skipped },
      { headers },
    )
  } catch {
    return Response.json({ error: 'Roster is unavailable.' }, { status: 503, headers })
  }
}
