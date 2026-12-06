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
    const reps = []
    const ids = new Set<string>()
    const emails = new Set<string>()

    let expectedCount: number | null = null

    do {
      const offset = reps.length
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

      for (const rep of data) {
        const email = rep.email.trim().toLowerCase()
        const displayName = rep.display_name.trim()
        const businessName = rep.business_name.trim()
        const slug = rep.public_site_slug?.trim()
        // PostgREST embeds a unique relation as an object and a to-many relation as an array.
        const subscriptions: Array<{ status: string }> = Array.isArray(rep.subscriptions)
          ? rep.subscriptions
          : [rep.subscriptions]
        const subscriptionStatus = eligibleSubscriptionStatuses.find((status) =>
          subscriptions.some((subscription) => subscription?.status === status),
        )
        // Finder treats this feed as a complete snapshot when checking linked accounts.
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || !displayName || !businessName ||
            !slug || !subscriptionStatus || ids.has(rep.id) || emails.has(email)) {
          throw new Error('Invalid roster identity.')
        }

        ids.add(rep.id)
        emails.add(email)
        reps.push({
          id: rep.id,
          email,
          display_name: displayName,
          business_name: businessName,
          public_site_slug: slug,
          status: 'active',
          account_classification: 'customer',
          subscription_status: subscriptionStatus,
          avatarUrl: rep.profile_photo_url?.trim() || null,
        })
      }
    } while (reps.length < expectedCount)

    return Response.json(
      { environment, generated_at: new Date().toISOString(), count: reps.length, reps },
      { headers },
    )
  } catch {
    return Response.json({ error: 'Roster is unavailable.' }, { status: 503, headers })
  }
}
