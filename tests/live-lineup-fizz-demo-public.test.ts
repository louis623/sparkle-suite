import { describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { buildPublicLiveLineup } from '@/lib/amethyst/public-live-lineup'
import { FIZZ_FESTIVAL_DEMO_REP_ID } from '@/lib/live-lineup/demo'
import { getEffectiveLiveQueueSnapshot } from '@/lib/live-lineup/service'
const fixture = {"schemaVersion":2,"revision":4,"show":{"generation":1,"partyIds":["FIZZDEMO"],"excludedPartyIds":[],"carryEntryIds":[],"startedAt":"2026-11-17T13:00:59.567Z"},"entries":[{"id":"FIZZDEMO:01-1","name":"Olivia","lastName":"Bennett","identityEligible":true,"sourceIdentityVersion":"demo-1","orderedAt":1794916859567},{"id":"FIZZDEMO:01-2","name":"Olivia","lastName":"Bennett","identityEligible":true,"sourceIdentityVersion":"demo-1","orderedAt":1794916860567},{"id":"FIZZDEMO:02-1","name":"Ava","lastName":"Mitchell","identityEligible":true,"sourceIdentityVersion":"demo-1","orderedAt":1794916919567},{"id":"FIZZDEMO:02-2","name":"Ava","lastName":"Mitchell","identityEligible":true,"sourceIdentityVersion":"demo-1","orderedAt":1794916920567},{"id":"FIZZDEMO:03-1","name":"Sophia","lastName":"Carter","identityEligible":true,"sourceIdentityVersion":"demo-1","orderedAt":1794916979567},{"id":"FIZZDEMO:03-2","name":"Sophia","lastName":"Carter","identityEligible":true,"sourceIdentityVersion":"demo-1","orderedAt":1794916980567},{"id":"FIZZDEMO:04-1","name":"Isabella","lastName":"Reed","identityEligible":true,"sourceIdentityVersion":"demo-1","orderedAt":1794917039567},{"id":"FIZZDEMO:04-2","name":"Isabella","lastName":"Reed","identityEligible":true,"sourceIdentityVersion":"demo-1","orderedAt":1794917040567},{"id":"FIZZDEMO:05-1","name":"Mia","lastName":"Sullivan","identityEligible":true,"sourceIdentityVersion":"demo-1","orderedAt":1794917099567},{"id":"FIZZDEMO:05-2","name":"Mia","lastName":"Sullivan","identityEligible":true,"sourceIdentityVersion":"demo-1","orderedAt":1794917100567},{"id":"FIZZDEMO:06-1","name":"Charlotte","lastName":"Hayes","identityEligible":true,"sourceIdentityVersion":"demo-1","orderedAt":1794917159567},{"id":"FIZZDEMO:07-1","name":"Amelia","lastName":"Brooks","identityEligible":true,"sourceIdentityVersion":"demo-1","orderedAt":1794917219567},{"id":"FIZZDEMO:08-1","name":"Harper","lastName":"Collins","identityEligible":true,"sourceIdentityVersion":"demo-1","orderedAt":1794917279567},{"id":"FIZZDEMO:09-1","name":"Evelyn","lastName":"Parker","identityEligible":true,"sourceIdentityVersion":"demo-1","orderedAt":1794917339567},{"id":"FIZZDEMO:10-1","name":"Abigail","lastName":"Foster","identityEligible":true,"sourceIdentityVersion":"demo-1","orderedAt":1794917399567},{"id":"FIZZDEMO:11-1","name":"Emily","lastName":"Dawson","identityEligible":true,"sourceIdentityVersion":"demo-1","orderedAt":1794917459567},{"id":"FIZZDEMO:12-1","name":"Ella","lastName":"Morgan","identityEligible":true,"sourceIdentityVersion":"demo-1","orderedAt":1794917519567},{"id":"FIZZDEMO:13-1","name":"Scarlett","lastName":"Ellis","identityEligible":true,"sourceIdentityVersion":"demo-1","orderedAt":1794917579567},{"id":"FIZZDEMO:14-1","name":"Grace","lastName":"Monroe","identityEligible":true,"sourceIdentityVersion":"demo-1","orderedAt":1794917639567},{"id":"FIZZDEMO:15-1","name":"Chloe","lastName":"Anderson","identityEligible":true,"sourceIdentityVersion":"demo-1","orderedAt":1794917699567},{"id":"FIZZDEMO:16-1","name":"Lily","lastName":"Prescott","identityEligible":true,"sourceIdentityVersion":"demo-1","orderedAt":1794917759567},{"id":"FIZZDEMO:17-1","name":"Nora","lastName":"James","identityEligible":true,"sourceIdentityVersion":"demo-1","orderedAt":1794917819567},{"id":"FIZZDEMO:18-1","name":"Hannah","lastName":"Whitaker","identityEligible":true,"sourceIdentityVersion":"demo-1","orderedAt":1794917879567},{"id":"FIZZDEMO:19-1","name":"Zoey","lastName":"Campbell","identityEligible":true,"sourceIdentityVersion":"demo-1","orderedAt":1794917939567},{"id":"FIZZDEMO:20-1","name":"Penelope","lastName":"Walsh","identityEligible":true,"sourceIdentityVersion":"demo-1","orderedAt":1794917999567},{"id":"FIZZDEMO:21-1","name":"Layla","lastName":"Henderson","identityEligible":true,"sourceIdentityVersion":"demo-1","orderedAt":1794918059567},{"id":"FIZZDEMO:22-1","name":"Victoria","lastName":"Quinn","identityEligible":true,"sourceIdentityVersion":"demo-1","orderedAt":1794918119567},{"id":"FIZZDEMO:23-1","name":"Natalie","lastName":"Spencer","identityEligible":true,"sourceIdentityVersion":"demo-1","orderedAt":1794918179567},{"id":"FIZZDEMO:24-1","name":"Stella","lastName":"Ramirez","identityEligible":true,"sourceIdentityVersion":"demo-1","orderedAt":1794918239567},{"id":"FIZZDEMO:25-1","name":"Audrey","lastName":"Sinclair","identityEligible":true,"sourceIdentityVersion":"demo-1","orderedAt":1794918299567}],"order":["FIZZDEMO:01-1","FIZZDEMO:01-2","FIZZDEMO:02-1","FIZZDEMO:02-2","FIZZDEMO:03-1","FIZZDEMO:03-2","FIZZDEMO:04-1","FIZZDEMO:04-2","FIZZDEMO:05-1","FIZZDEMO:05-2","FIZZDEMO:06-1","FIZZDEMO:07-1","FIZZDEMO:08-1","FIZZDEMO:09-1","FIZZDEMO:10-1","FIZZDEMO:11-1","FIZZDEMO:12-1","FIZZDEMO:13-1","FIZZDEMO:14-1","FIZZDEMO:15-1","FIZZDEMO:16-1","FIZZDEMO:17-1","FIZZDEMO:18-1","FIZZDEMO:19-1","FIZZDEMO:20-1","FIZZDEMO:21-1","FIZZDEMO:22-1","FIZZDEMO:23-1","FIZZDEMO:24-1","FIZZDEMO:25-1"],"held":[],"revealedIds":[],"undo":null,"publisher":{"id":"fizz-festival-demo","claimId":"acde0000-0000-4000-8000-000000000018","epoch":2,"lastSequence":1,"leaseExpiresAt":"2026-11-17T13:02:29.567Z"},"lastReceivedAt":"2026-11-17T13:00:59.567Z","lastReadyAt":"2026-11-17T13:00:59.567Z","lastChangedAt":"2026-11-17T13:00:59.567Z","parserState":"ready","sourceVersion":"demo-1.0.0"} as const
type Row = Record<string, unknown>
const demoRep = FIZZ_FESTIVAL_DEMO_REP_ID
const otherRep = '33333333-3333-4333-8333-333333333333'
// Twelve hours after the last demo heartbeat, as seen in Live: the owner is not viewing the Workspace.
const now = Date.parse(fixture.lastReceivedAt) + 12 * 3_600_000
// The stopped, idle-expired control row Live holds for the demo: no run_ready_since, no seen_order_ids.
const stoppedControl = (repId: string): Row => ({
  rep_id: repId, revision: 7, mode: 'stopped', run_id: '3c1fc657-4473-4cbb-92b5-404a70f858dd',
  started_at: '2026-11-28T01:16:27.703Z', stopped_at: '2026-11-28T03:16:28.259Z', stop_reason: 'idle', changed_by: 'auto',
  selection_epoch: 0, last_extension_seen_at: null, worker_version: null, reader_version: null, tab_present: false,
  reader_responding: false, source_status: 'unknown', ack_control_revision: null, last_new_order_at: null,
  idle_deadline_at: '2026-11-28T03:16:27.703Z', run_lineup_revision: null, run_generation: null, last_public_empty_at: null,
  stopped_selection_epoch: 0, stopped_party_ids: ['FIZZDEMO'], auto_check_new_parties: false, run_ready_since: null,
  seen_order_ids: [], updated_at: '2026-11-28T03:16:28.259Z',
})
/** Read-only adapter: any insert, update or rpc is a test failure, so it also proves the demo read writes nothing. */
function readOnlyDb(repId: string, state: unknown) {
  const tables: Record<string, Row> = {
    live_lineup_states: { rep_id: repId, revision: (state as { revision: number }).revision, state },
    live_lineup_show_controls: stoppedControl(repId),
  }
  const from = vi.fn((table: string) => {
    const query = { select: () => query, eq: () => query, maybeSingle: async () => ({ data: structuredClone(tables[table] ?? null), error: null }) }
    return query
  })
  return { db: { from } as unknown as SupabaseClient, from }
}
const seed = () => JSON.parse(JSON.stringify(fixture))
const publicView = async (repId: string, state: unknown) => {
  const { db, from } = readOnlyDb(repId, state)
  const snapshot = await getEffectiveLiveQueueSnapshot(db, repId, now)
  expect(from.mock.calls.every(([table]) => table === 'live_lineup_states' || table === 'live_lineup_show_controls')).toBe(true)
  return buildPublicLiveLineup(snapshot, 'grouped-v1')
}

describe('Fizz Festival demo public Live Lineup', () => {
  it('shows all 30 demo orders as 25 live customers even with a stopped control row and an old heartbeat', async () => {
    const result = await publicView(demoRep, seed())
    expect(result.liveQueueState).toBe('live')
    expect(result.liveQueueShow?.phase).toBe('active')
    expect(result.liveQueueEntries).toHaveLength(25)
    expect(result.liveQueueOrderCount).toBe(30)
    expect(result.liveQueueEntries[0].label).toBe('Currently Unboxing')
    expect(result.liveQueueSummary).toBe('Live Lineup is updating automatically.')
    expect(result.liveQueueSummary).not.toContain('open lineup')
  })
  it('leaves another rep unchanged, even when its stored state copies the demo marker', async () => {
    const result = await publicView(otherRep, seed())
    expect(result.liveQueueState).toBe('offline')
    expect(result.liveQueueEntries).toEqual([])
    expect(result.liveQueueSummary).toBe('Check the calendar for the next show.')
  })
  it('leaves the demo rep unchanged once a real publisher replaces the demo marker', async () => {
    const real = seed(); real.publisher.id = 'real-publisher'; real.sourceVersion = '2.0.13'
    const result = await publicView(demoRep, real)
    expect(result.liveQueueState).toBe('offline')
    expect(result.liveQueueEntries).toEqual([])
    expect(result.liveQueueSummary).toBe('Check the calendar for the next show.')
  })
})
