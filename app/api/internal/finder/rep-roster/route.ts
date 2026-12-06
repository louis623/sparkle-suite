import { timingSafeEqual } from 'node:crypto'
import { createAdminClient } from '@/lib/supabase/admin'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const smokeSupabaseUrl = 'https://pukemqiwlyqmyytxkdmo.supabase.co'
const smokeProjectId = 'prj_VTY0rpz2O3VBJqJv69iBz8tzLexQ'
const pageSize = 500
const headers = { 'cache-control': 'no-store' }

export async function GET(request: Request) {
  const token = process.env.SPARKLE_FINDER_TO_SUITE_ROSTER_TOKEN?.trim()
  if (
    !token ||
    process.env.VERCEL_ENV !== 'preview' ||
    process.env.VERCEL_PROJECT_ID !== smokeProjectId ||
    process.env.NEXT_PUBLIC_SUPABASE_URL !== smokeSupabaseUrl
  ) {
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
          'id, email, display_name, business_name, public_site_slug, profile_photo_url, subscriptions!inner()',
          { count: 'exact' },
        )
        .eq('status', 'active')
        .eq('account_classification', 'customer')
        .eq('subscriptions.status', 'active')
        .gt('subscriptions.monthly_amount', 0)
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
        // Finder treats this feed as a complete snapshot when checking linked accounts.
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || !displayName || !businessName ||
            !slug || ids.has(rep.id) || emails.has(email)) {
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
          subscription_status: 'active',
          avatarUrl: rep.profile_photo_url?.trim() || null,
        })
      }
    } while (reps.length < expectedCount)

    return Response.json(
      { environment: 'smoke', generated_at: new Date().toISOString(), count: reps.length, reps },
      { headers },
    )
  } catch {
    return Response.json({ error: 'Roster is unavailable.' }, { status: 503, headers })
  }
}
