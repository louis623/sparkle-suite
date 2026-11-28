import 'server-only'
import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { isDeepStrictEqual } from 'node:util'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { LiveQueueSnapshot } from '@/lib/services/types'
import { LIVE_LINEUP_CONNECTION_CODE_TABLE } from '@/lib/services/live-queue'
import { projectPublicLineup, projectPublicRunToken } from '@/lib/amethyst/public-live-lineup'
import { liveLineupOwnerMutationsAvailable } from './runtime-mode'
import { refreshFizzFestivalDemo } from './demo-server'
import { demoLineupHeartbeat, isFizzFestivalDemoState } from './demo'
import { applyLineupCommand, applySourcePacket, buildWorkspaceLineupSnapshot, canonicalizeLineupTimestamps, claimPublisher, createLineupState, healLineupStateTimestamps, isClaimId, isLineupState, lineupFreshness, parseLineupCommand, parsePublisherDiagnostics } from './model'
import type { LineupState, SourceDescriptor, WorkspaceLineupSnapshot } from './types'
import { CONTROL_FIELDS, parseControlRow, projectShowControl, showAction, showRevision, showSourceStatus, showTime, showUuid, showVersion } from './show-control'
import type { ControlRow, ShowCommand, ShowCommandReceipt } from './show-control'

export class LineupServiceError extends Error {
  constructor(public code: string, public status = 503) { super(code) }
}
const missingSchema = (error: { code?: string } | null) => error?.code === '42P01' || error?.code === 'PGRST205'

/** Server-only access. Callers MUST supply an authenticated/strictly resolved tenant, never a request-body rep ID. */
export async function readLineupState(db: SupabaseClient, repId: string): Promise<LineupState | null> {
  const { data, error } = await db.from('live_lineup_states').select('rep_id,revision,state').eq('rep_id', repId).maybeSingle()
  if (missingSchema(error)) return null // Additive rollout: legacy stays read-only until schema/client migration.
  if (error) throw new LineupServiceError('lineup_unavailable')
  if (!data) return null
  if (data.rep_id !== repId) throw new LineupServiceError('invalid_stored_lineup')
  // Heal-on-read: Postgres/service-role µs ISO (…314700Z) must not brick the publisher with invalid_stored_lineup.
  // Only known-safe timestamp skew is normalized; other corruption still fails closed.
  const state = isLineupState(data.state) ? data.state : healLineupStateTimestamps(data.state)
  if (!state || Number(data.revision) !== state.revision) throw new LineupServiceError('invalid_stored_lineup')
  return state
}

export async function readLineupControl(db: SupabaseClient, repId: string): Promise<ControlRow | null> {
  const { data, error } = await db.from('live_lineup_show_controls').select(CONTROL_FIELDS).eq('rep_id',repId).maybeSingle()
  if (missingSchema(error)) return null
  if (error) throw new LineupServiceError('lineup_unavailable')
  if (!data) return null
  const control = parseControlRow(data,repId)
  if (!control) throw new LineupServiceError('invalid_lineup_receipt')
  return control
}

function noLineupYet(repId: string, now: number, authorized: boolean, revision = 0): WorkspaceLineupSnapshot {
  return {
    revision, connection: 'offline', lastReceivedAt: null, lastChangedAt: null,
    sourceVersion: null, canManage: false, authorized, canRecover: false,
    runtimeWritable: liveLineupOwnerMutationsAvailable(), tenantContext: repId,
    serverTime: new Date(now).toISOString(), freshUntil: null, freshForMs: 0,
    entries: [], heldEntries: [], undoAvailable: false,
    warning: 'No Live Lineup data yet.',
  }
}

export async function getWorkspaceLineup(db: SupabaseClient, repId: string, now = Date.now(), authorized = false): Promise<WorkspaceLineupSnapshot> {
  await refreshFizzFestivalDemo(db, repId, now, authorized)
  const [state, control] = await Promise.all([readLineupState(db, repId),readLineupControl(db,repId)])
  const { showControl, extensionStatus } = projectShowControl(control,state,now)
  if (state?.lastReadyAt) {
    const snapshot = buildWorkspaceLineupSnapshot(state, now, authorized), runtimeWritable = liveLineupOwnerMutationsAvailable()
    return {...snapshot, showControl, extensionStatus, canManage: snapshot.canManage && runtimeWritable, canRecover: snapshot.canRecover && runtimeWritable, runtimeWritable, tenantContext: repId}
  }
  // No current lineup. Do not read live_queue.queue; a retired payload is not current data.
  return {...noLineupYet(repId, now, authorized, state?.revision ?? 0),showControl,extensionStatus}
}

/** Only this projection may reach customer sites: no order/device IDs, token/code, holds, or undo history. */
export async function getEffectiveLiveQueueSnapshot(db: SupabaseClient, repId: string, now = Date.now()): Promise<LiveQueueSnapshot | null> {
  const [storedState, storedControl] = await Promise.all([readLineupState(db, repId),readLineupControl(db,repId)])
  // Fizz Festival demo only: the simulated source has no extension, so it can never confirm orders or renew its own
  // heartbeat for public readers. Read it as a freshly connected legacy lineup, in memory only (no write), without
  // show-control gating. Real reps never match: the rep id and the demo source/publisher marker must both match.
  const demo = isFizzFestivalDemoState(repId, storedState)
  const state = demo ? demoLineupHeartbeat(repId, storedState, now) ?? storedState : storedState
  const control = demo ? null : storedControl
  const {showControl, allowRows} = projectShowControl(control,state,now)
  const serverTime = new Date(now).toISOString()
  const publicShow = {phase:showControl.phase,revision:showControl.revision,deadline:showControl.deadline,serverTime,
    runToken:showControl.runId ? projectPublicRunToken(repId,showControl.runId) : null}
  if (!state?.lastReadyAt) {
    return {
      show:publicShow,
      syncCode: '', queue: [], queueLength: 0, currentCustomer: null, onDeckCustomer: null,
      lastUpdated: null, ageSeconds: null, staleAfterSeconds: 45, isFresh: false,
      revision: state?.revision ?? 0, sourceReady: false, serverTime,
    }
  }
  const workspace = buildWorkspaceLineupSnapshot(state, now)
  const configured = allowRows && !state.bootstrapPending && (state.show !== null || state.entries.length === 0)
  const confirmedIds = control?.run_id ? new Set(control.seen_order_ids ?? []) : null
  const publicEntries = configured ? workspace.entries.filter(entry=>!confirmedIds || confirmedIds.has(entry.id)) : []
  const queue = publicEntries.map(entry => entry.name)
  const lastUpdated = state.lastReadySourceAt ?? state.lastReadyAt
  const ageSeconds = Math.max(0, (now - Date.parse(lastUpdated)) / 1000)
  return {
    show:publicShow,
    syncCode: '', queue, queueLength: queue.length, currentCustomer: queue[0] ?? null, onDeckCustomer: queue[1] ?? null,
    lastUpdated: configured ? lastUpdated : null, ageSeconds, staleAfterSeconds: 45, isFresh: configured && workspace.connection === 'connected',
    ...(configured && state.parserState === 'invalid' && state.publisher?.capabilities === 'lineup-2.0.5' && workspace.connection === 'delayed'
      ? {invalidHeartbeatRemainingSeconds: Math.max(0, (Date.parse(state.publisher.leaseExpiresAt) - now) / 1000)} : {}),
    revision: state.revision, sourceReady: configured && state.parserState === 'ready', serverTime,
    ...(configured ? {presentation: projectPublicLineup({scope: `${repId}:${state.show?.generation ?? 0}`,
      entries: publicEntries, events: (state.revealEvents ?? []).filter(event => !control?.run_ready_since || Date.parse(event.at) >= Date.parse(control.run_ready_since)), cursor: state.revealEventCursor ?? 0, now})} : {}),
  }
}

type CommitGuard = {kind: 'claim' | 'configure' | 'source' | 'owner'; claimId?: string; epoch?: number; generation?: number; requireFresh?: boolean; observationTime?: string; renewInvalidLease?: boolean; controlRevision?: number; autoExcludedPartyIds?: string[]; acceptedOrderIds?: string[]}
async function saveState(db: SupabaseClient, repId: string, expectedRevision: number, state: LineupState, tokenId?: string, guard?: CommitGuard) {
  // Canonicalize on every write (Workspace owner mutations, publisher claim/source, service-role via this path)
  // so lastChangedAt / lease / observation times always match JS toISOString() (3 ms digits).
  const canonical = canonicalizeLineupTimestamps(state)
  if (!canonical) throw new LineupServiceError('capacity_exceeded', 409)
  state = canonical
  const { data, error } = await db.rpc('live_lineup_commit', {
    p_rep_id: repId, p_expected_revision: expectedRevision, p_state: state, p_token_id: tokenId ?? null,
    p_guard: guard ?? {kind: 'owner'},
  })
  if (error?.code === '28000') throw new LineupServiceError('unauthorized', 401)
  if (error?.code === '55000') throw new LineupServiceError('source_not_ready', 409)
  if (error?.code === '55001') throw new LineupServiceError('publisher_conflict', 409)
  if (error?.code === '55003') throw new LineupServiceError('control_conflict', 409)
  if (error?.code === '55002') throw new LineupServiceError('stale_observation', 409)
  if (error?.code === '54000') throw new LineupServiceError('capacity_exceeded', 409)
  if (error) throw new LineupServiceError('lineup_unavailable')
  if (!Array.isArray(data) || data.length !== 1) throw new LineupServiceError('revision_conflict', 409)
  const receipt = data[0]
  // A success receipt must prove the exact intended tenant/revision/state, not merely contain one row.
  // JSONB reorders object keys, so structural comparison is required instead of JSON.stringify equality.
  if (!receipt || receipt.rep_id !== repId || Number(receipt.revision) !== state.revision
    || !isLineupState(receipt.state) || !isDeepStrictEqual(receipt.state, state)) {
    throw new LineupServiceError('invalid_lineup_receipt')
  }
  return receipt.state
}

export async function changeLineup(db: SupabaseClient, repId: string, input: unknown, now = Date.now()) {
  const state = await readLineupState(db, repId)
  if (!state?.lastReadyAt) throw new LineupServiceError('upgraded_source_required', 409)
  const result = applyLineupCommand(state, input, now)
  if (!result.ok) throw new LineupServiceError(result.code, result.code === 'invalid_payload' ? 400 : 409)
  const command = parseLineupCommand(input)!
  await saveState(db, repId, state.revision, result.state, undefined, {kind: 'owner', requireFresh: !['start-show','filter-parties'].includes(command.type)})
  const {showControl,extensionStatus} = projectShowControl(await readLineupControl(db,repId),result.state,now)
  return {...buildWorkspaceLineupSnapshot(result.state, now, true),runtimeWritable:true,tenantContext:repId,showControl,extensionStatus}
}

export const hashPublisherToken = (token: string) => createHash('sha256').update(token).digest('hex')
const publisherUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const publisherLabel = (value: unknown): value is string => typeof value === 'string' && !!value
  && value === value.trim() && value.length <= 80 && !/[\u0000-\u001f\u007f]/.test(value)
const MAX_ACTIVE_PUBLISHERS = 8
const MAX_LISTED_PUBLISHERS = 100
const AUTH_CLOCK_SKEW_MS = 30_000
type Publisher = { id: string; rep_id: string; label: string; created_at: string; expires_at: string; revoked_at: string | null }
type PublisherAuthRow = Publisher & { token_hash: string }
type AuthenticatedPublisher = Publisher & { durableTokenId: string | null }
type PublisherListRow = Publisher & { is_valid: boolean }
type PublisherListReceipt = { checked_at: string; active_count: number | string; listed_count: number | string; publishers: unknown[] }
type PublisherIssueRow = Publisher & { active_count: number | string }
const validDate = (value: unknown): value is string => typeof value === 'string' && Number.isFinite(Date.parse(value))
function validatedPublisher(value: unknown, expectedRepId: string): Publisher | null {
  if (!value || typeof value !== 'object') return null
  const row = value as Partial<Publisher>
  if (typeof row.id !== 'string' || !publisherUuid.test(row.id) || row.id !== row.id.toLowerCase()
    || typeof row.rep_id !== 'string' || !publisherUuid.test(row.rep_id) || row.rep_id !== expectedRepId
    || !publisherLabel(row.label) || !validDate(row.created_at) || !validDate(row.expires_at)
    || Date.parse(row.expires_at) <= Date.parse(row.created_at)
    || !(row.revoked_at === null || validDate(row.revoked_at))
    || (row.revoked_at !== null && Date.parse(row.revoked_at) < Date.parse(row.created_at))) return null
  return row as Publisher
}
const publicPublisher = (p: Publisher, activeId?: string, now = Date.now()) => ({ id: p.id, label: p.label, createdAt: p.created_at, expiresAt: p.expires_at, revokedAt: p.revoked_at, active: p.id === activeId && !p.revoked_at && Date.parse(p.expires_at) > now })

export async function listPublishers(db: SupabaseClient, repId: string) {
  if (!publisherUuid.test(repId)) throw new LineupServiceError('invalid_tenant', 400)
  const tenant = repId.toLowerCase()
  // The SQL receipt includes every still-valid credential (bounded by the issuance cap)
  // plus recent audit history. Its count proves a hostile/truncated response did not hide
  // a credential that the owner must be able to revoke.
  const { data, error } = await db.rpc('live_lineup_list_publishers', { p_rep_id: tenant })
  if (error) throw new LineupServiceError('publisher_setup_unavailable')
  if (!Array.isArray(data) || data.length !== 1 || !data[0] || typeof data[0] !== 'object') throw new LineupServiceError('invalid_publisher_receipt')
  const receipt = data[0] as Partial<PublisherListReceipt>
  const expectedActiveCount = Number(receipt.active_count), listedCount = Number(receipt.listed_count)
  if (!validDate(receipt.checked_at) || !Array.isArray(receipt.publishers)
    || !Number.isSafeInteger(expectedActiveCount) || expectedActiveCount < 0 || expectedActiveCount > MAX_ACTIVE_PUBLISHERS
    || !Number.isSafeInteger(listedCount) || listedCount !== receipt.publishers.length
    || listedCount < expectedActiveCount || listedCount > MAX_LISTED_PUBLISHERS) throw new LineupServiceError('invalid_publisher_receipt')
  const ids = new Set<string>()
  let observedActiveCount = 0
  const checked = Date.parse(receipt.checked_at)
  const publishers = receipt.publishers.map(value => {
    const raw = value as Partial<PublisherListRow>
    const publisher = validatedPublisher(value, tenant)
    if (!publisher || ids.has(publisher.id) || typeof raw.is_valid !== 'boolean') throw new LineupServiceError('invalid_publisher_receipt')
    const shouldBeValid = publisher.revoked_at === null && Date.parse(publisher.expires_at) > checked
    if (Date.parse(publisher.created_at) > checked || (publisher.revoked_at !== null && Date.parse(publisher.revoked_at) > checked)
      || raw.is_valid !== shouldBeValid) throw new LineupServiceError('invalid_publisher_receipt')
    ids.add(publisher.id)
    if (raw.is_valid) observedActiveCount++
    return publisher
  })
  if (observedActiveCount !== expectedActiveCount) throw new LineupServiceError('invalid_publisher_receipt')
  const state = await readLineupState(db, tenant)
  return publishers.map(p => publicPublisher(p, state?.publisher?.id, checked))
}

export async function issuePublisher(db: SupabaseClient, repId: string, label: unknown, now = Date.now()) {
  if (!publisherUuid.test(repId)) throw new LineupServiceError('invalid_tenant', 400)
  const tenant = repId.toLowerCase()
  if (typeof label !== 'string' || !publisherLabel(label.trim())) throw new LineupServiceError('invalid_label', 400)
  const token = `sslp_${randomBytes(32).toString('base64url')}`
  const id = randomUUID(), normalizedLabel = label.trim()
  const { data, error } = await db.rpc('live_lineup_issue_publisher', {
    p_rep_id: tenant, p_token_id: id, p_token_hash: hashPublisherToken(token), p_label: normalizedLabel,
  })
  if (error?.code === '54000') throw new LineupServiceError('publisher_limit_reached', 409)
  if (error) throw new LineupServiceError('publisher_setup_unavailable')
  if (!Array.isArray(data) || data.length !== 1) throw new LineupServiceError('invalid_publisher_receipt')
  const raw = data[0] as Partial<PublisherIssueRow>
  const row = validatedPublisher(data[0], tenant)
  const count = Number(raw?.active_count)
  const lifetime = row ? Date.parse(row.expires_at) - Date.parse(row.created_at) : NaN
  if (!row || row.id !== id || row.label !== normalizedLabel || row.revoked_at !== null
    || !Number.isSafeInteger(count) || count < 1 || count > MAX_ACTIVE_PUBLISHERS
    || lifetime !== 90 * 86_400_000) {
    throw new LineupServiceError('invalid_publisher_receipt')
  }
  // One-time owner response only. Never log token or put it in a URL, public payload, or synced storage.
  return { publisher: publicPublisher(row, undefined, now), token }
}

export async function revokePublisher(db: SupabaseClient, repId: string, id: unknown) {
  if (!publisherUuid.test(repId)) throw new LineupServiceError('invalid_tenant', 400)
  const tenant = repId.toLowerCase()
  if (typeof id !== 'string' || !publisherUuid.test(id)) throw new LineupServiceError('invalid_publisher', 400)
  const publisherId = id.toLowerCase()
  // Revocation and selected-lease invalidation must commit together. A separate state write
  // could race a heartbeat/claim and either leave the revoked device connected or evict its replacement.
  const { data, error } = await db.rpc('live_lineup_revoke_publisher', { p_rep_id: tenant, p_token_id: publisherId })
  if (error) throw new LineupServiceError('publisher_setup_unavailable')
  if (Array.isArray(data) && data.length === 0) throw new LineupServiceError('publisher_not_found', 404)
  if (!Array.isArray(data) || data.length !== 1 || data[0]?.publisher_id !== publisherId || data[0]?.rep_id !== tenant
    || typeof data[0]?.revoked_at !== 'string' || !Number.isFinite(Date.parse(data[0].revoked_at))
    || typeof data[0]?.invalidated !== 'boolean') throw new LineupServiceError('invalid_publisher_receipt')
}

async function authenticatePublisher(db: SupabaseClient, credential: string | null, now: number): Promise<AuthenticatedPublisher> {
  if (credential && /^[A-Z0-9]{3}-[0-9]{4}$/.test(credential)) {
    const { data, error } = await db.from(LIVE_LINEUP_CONNECTION_CODE_TABLE).select('rep_id,sync_code').eq('sync_code', credential).limit(2)
    if (error) throw new LineupServiceError('publisher_service_unavailable')
    if (!Array.isArray(data) || data.length !== 1) throw new LineupServiceError('unauthorized', 401)
    const row = data[0] as { rep_id?: unknown; sync_code?: unknown }
    const repId = typeof row.rep_id === 'string' ? row.rep_id.toLowerCase() : ''
    if (!publisherUuid.test(repId) || row.sync_code !== credential) throw new LineupServiceError('unauthorized', 401)
    return {
      id: repId, rep_id: repId, label: 'Workspace code',
      created_at: new Date(0).toISOString(), expires_at: new Date(8_640_000_000_000_000).toISOString(),
      revoked_at: null, durableTokenId: null,
    }
  }
  if (!credential || !/^sslp_[A-Za-z0-9_-]{43}$/.test(credential)) throw new LineupServiceError('unauthorized', 401)
  const tokenHash = hashPublisherToken(credential)
  const { data, error } = await db.from('live_lineup_publisher_tokens').select('id,rep_id,token_hash,label,created_at,expires_at,revoked_at').eq('token_hash', tokenHash).maybeSingle()
  if (error) throw new LineupServiceError('publisher_service_unavailable')
  // Retain 2.0.1 token acceptance so an already-paired browser is not interrupted
  // before Chrome installs the assigned-code update.
  const tenant = data && typeof data === 'object' && typeof data.rep_id === 'string' ? data.rep_id.toLowerCase() : ''
  const publisher = validatedPublisher(data, tenant)
  if (!publisher || (data as Partial<PublisherAuthRow>)?.token_hash !== tokenHash || publisher.rep_id !== tenant
    || publisher.revoked_at || Date.parse(publisher.created_at) > now + AUTH_CLOCK_SKEW_MS
    || Date.parse(publisher.expires_at) <= now) throw new LineupServiceError('unauthorized', 401)
  return { ...publisher, durableTokenId: publisher.id }
}

function controlRpcError(error: {code?:string}) {
  if (error.code === '28000') return new LineupServiceError('unauthorized',401)
  if (error.code === '22023') return new LineupServiceError('invalid_payload',400)
  if (error.code === 'PGRST202' || missingSchema(error)) return new LineupServiceError('show_control_unavailable',503)
  return new LineupServiceError('lineup_unavailable')
}
function controlResult(value: unknown, repId: string, statuses: string[]) {
  const result = value as {status?:unknown; control?:unknown; receipt?:unknown; serverTime?:unknown} | null
  const row = parseControlRow(result?.control,repId)
  if (!result || typeof result.status !== 'string' || !statuses.includes(result.status) || !row
    || !showTime(result.serverTime)) throw new LineupServiceError('invalid_lineup_receipt')
  return {status:result.status,row,receipt:result.receipt,serverTime:result.serverTime}
}
function controlRevisionOf(value: unknown) {
  if (value === undefined) return undefined
  const revision = (value as {revision?:unknown} | null)?.revision
  if (!showRevision(revision) || Object.keys(value as object).length !== 1) throw new LineupServiceError('invalid_payload',400)
  return revision
}
export async function submitShowControl(db: SupabaseClient, repId: string, input: unknown, origin: 'workspace'|'extension', tokenId: string|null = null) {
  const command = input as Partial<ShowCommand> | null
  if (!showAction(command?.type) || !showUuid(command?.requestId) || !showRevision(command?.expectedControlRevision))
    throw new LineupServiceError('invalid_payload',400)
  const {data,error} = await db.rpc('live_lineup_control_command',{p_rep_id:repId,p_action:command.type,
    p_request_id:command.requestId,p_expected_revision:command.expectedControlRevision,p_actor:origin,p_token_id:tokenId})
  if (error) throw controlRpcError(error)
  const outcome = controlResult(data,repId,['applied','conflict'])
  if (outcome.status === 'conflict') throw new LineupServiceError('control_conflict',409)
  const reply = outcome.receipt as {request_id?:unknown; action?:unknown; resulting_revision?:unknown; run_id?:unknown} | null
  const revision = typeof reply?.resulting_revision === 'string' ? Number(reply.resulting_revision) : reply?.resulting_revision
  if (reply?.request_id !== command.requestId || reply.action !== command.type || !showRevision(revision)
    || revision !== command.expectedControlRevision + 1 || revision > outcome.row.revision
    || !(reply.run_id === null && command.type === 'show-stop' || showUuid(reply.run_id)))
    throw new LineupServiceError('invalid_lineup_receipt')
  const receipt:ShowCommandReceipt = {requestId:command.requestId,action:command.type,revision,runId:reply.run_id}
  return {receipt,serverTime:outcome.serverTime}
}

export async function extensionShowControl(db: SupabaseClient, token: string|null, input: {action?:unknown; requestId?:unknown; expectedControlRevision?:unknown; checkin?:unknown}, now = Date.now()) {
  const publisher = await authenticatePublisher(db,token,now)
  const repId = publisher.rep_id
  if (showAction(input.action)) {
    const {receipt,serverTime} = await submitShowControl(db,repId,{...input,type:input.action},'extension',publisher.durableTokenId)
    const [state,row] = await Promise.all([readLineupState(db,repId),readLineupControl(db,repId)])
    const {showControl,extensionStatus} = projectShowControl(row,state,Date.parse(serverTime))
    return {protocol:1,serverTime,showControl,extensionStatus,receipt}
  }
  const info = input.checkin as {workerVersion?:unknown;readerVersion?:unknown;sourceStatus?:unknown;
    tabPresent?:unknown;readerResponding?:unknown;ackControlRevision?:unknown} | null
  if (!showVersion(info?.workerVersion) || !(info.readerVersion === null || showVersion(info.readerVersion))
    || !showSourceStatus(info.sourceStatus) || typeof info.tabPresent !== 'boolean' || typeof info.readerResponding !== 'boolean'
    || info.readerResponding && !info.tabPresent || !(info.ackControlRevision === null || showRevision(info.ackControlRevision)))
    throw new LineupServiceError('invalid_payload',400)
  const {data,error} = await db.rpc('live_lineup_control_checkin',{p_rep_id:repId,p_worker_version:info.workerVersion,
    p_reader_version:info.readerVersion,p_source_status:info.sourceStatus,p_tab_present:info.tabPresent,
    p_reader_responding:info.readerResponding,p_ack_revision:info.ackControlRevision,p_token_id:publisher.durableTokenId})
  if (error) throw controlRpcError(error)
  const result = controlResult(data,repId,['ok'])
  const state = await readLineupState(db,repId)
  const {showControl,extensionStatus} = projectShowControl(result.row,state,Date.parse(result.serverTime))
  return {protocol:1,serverTime:result.serverTime,showControl,extensionStatus}
}

function claimReceipt(state: LineupState, now: number) {
  return { generation: state.show?.generation ?? 0, publisherId: state.publisher!.id, epoch: state.publisher!.epoch, revision: state.revision,
    claimId: state.publisher!.claimId, capabilities: state.publisher!.capabilities ?? null,
    acceptedSequence: state.publisher!.lastSequence, serverTime: new Date(now).toISOString(), leaseExpiresAt: state.publisher!.leaseExpiresAt }
}

function sourceDescriptor(state: LineupState | null, now: number): SourceDescriptor {
  const show = state?.show
  return {
    protocol: 2,
    orderScope: 'selected-parties',
    generation: show?.generation ?? 0,
    scope: show ? {
      partyIds: [...show.partyIds], excludedPartyIds: [...show.excludedPartyIds],
      // Epoch prevents compatible older publishers applying the retired cutoff.
      startedAt: '1970-01-01T00:00:00.000Z', carryEntryIds: [],
    } : null,
    serverTime: new Date(now).toISOString(),
  }
}

/** Private setup read, not a lease or a ready heartbeat. The worker must require
 * deliberate source selection and echo this generation when claiming/publishing.
 * A new generation requires a new claim and fresh observation, never a replay. */
export async function describeSource(db: SupabaseClient, token: string | null, now = Date.now()): Promise<SourceDescriptor> {
  const publisher = await authenticatePublisher(db, token, now)
  const state = await readLineupState(db, publisher.rep_id)
  return sourceDescriptor(state, now)
}

const sourcePartyId = (value: unknown): value is string => typeof value === 'string' && /^[A-Za-z0-9][A-Za-z0-9_-]{0,60}$/.test(value)
function sourcePartyList(value: unknown, allowEmpty = false): string[] {
  if (!Array.isArray(value) || (!allowEmpty && value.length === 0) || value.length > 100
    || !value.every(sourcePartyId) || new Set(value).size !== value.length) throw new LineupServiceError('invalid_payload', 400)
  return [...value].sort()
}

/** Assigned-code authenticated plumbing for the old one-code experience. It can only
 * configure the currently leased publisher for its own tenant; it cannot choose a rep. */
export async function configureSourceParties(db: SupabaseClient, token: string | null, generation: unknown,
  partyIds: unknown, excludedPartyIds: unknown, now = Date.now(), proof?: {claimId?: unknown; epoch?: unknown; publisherId?: unknown; capabilities?: unknown; control?:unknown}): Promise<SourceDescriptor> {
  if (!Number.isSafeInteger(generation) || (generation as number) < 0) throw new LineupServiceError('invalid_payload', 400)
  const detected = sourcePartyList(partyIds), excluded = sourcePartyList(excludedPartyIds, true)
  if (excluded.some(id => !detected.includes(id))) throw new LineupServiceError('invalid_scope', 409)
  const publisher = await authenticatePublisher(db, token, now)
  const controlRevision = controlRevisionOf(proof?.control)
  let initialExclusions: string[]|undefined
  const upgradedRequest = proof?.capabilities === 'lineup-2.0.5'
  if (upgradedRequest && (!isClaimId(proof.claimId) || !Number.isSafeInteger(proof.epoch) || proof.publisherId !== publisher.id)) throw new LineupServiceError('publisher_conflict', 409)
  for (let attempt = 0; attempt < 3; attempt++) {
    const state = await readLineupState(db, publisher.rep_id)
    if (!state?.publisher || Date.parse(state.publisher.leaseExpiresAt) <= now) {
      // Assigned-code extension 2.0.4 discovers party scope before its first claim
      // after a worker restart. Let that setup request remain a read-only no-op so
      // the next publisher step can acquire the lease; the following poll applies
      // the scope. Durable credentials must keep the stricter lease-first contract.
      if (publisher.durableTokenId === null && !upgradedRequest) return sourceDescriptor(state, now)
      throw new LineupServiceError('lease_required', 409)
    }
    if (state.publisher.id !== publisher.id) throw new LineupServiceError('lease_required', 409)
    if (state.publisher.capabilities === 'lineup-2.0.5' && !upgradedRequest
      || upgradedRequest && (state.publisher.claimId !== proof!.claimId || state.publisher.epoch !== proof!.epoch || state.publisher.capabilities !== 'lineup-2.0.5')) {
      throw new LineupServiceError('publisher_conflict', 409)
    }
    if ((state.show?.generation ?? 0) !== generation) throw new LineupServiceError('show_changed', 409)
    const canonicalExclusions = state.show?.excludedPartyIds ?? []
    if (initialExclusions && !isDeepStrictEqual(initialExclusions,canonicalExclusions))
      throw new LineupServiceError('revision_conflict',409)
    initialExclusions = canonicalExclusions
    // An explicit Start without known parties adopts one first party. Older
    // publishers retain the same configuration contract until they upgrade.
    const control = controlRevision === undefined ? null : await readLineupControl(db,publisher.rep_id)
    const firstChoices = control?.auto_check_new_parties && !state.show ? detected.filter(id=>!excluded.includes(id)) : []
    const autoExcludedPartyIds = firstChoices.slice(1)
    const appliedExclusions = [...new Set([...excluded,...autoExcludedPartyIds])].sort()
    let next: LineupState
    if (!state.show) {
      if (!state.lastReadyAt) throw new LineupServiceError('source_not_ready', 409)
      const parties = [...new Set([...detected, ...state.entries.map(entry => entry.id.split(':')[0])])].sort()
      if (parties.length > 100 || parties.some(id => !sourcePartyId(id))) throw new LineupServiceError('invalid_scope', 409)
      const started = applyLineupCommand(state, {
        type: 'start-show', partyIds: parties, carryEntryIds: state.entries.map(entry => entry.id),
        confirmed: true, expectedRevision: state.revision,
      }, now)
      if (!started.ok || !started.state.show) throw new LineupServiceError(started.ok ? 'invalid_scope' : started.code, 409)
      next = { ...started.state, bootstrapPending: true, show: { ...started.state.show, excludedPartyIds: appliedExclusions } }
    } else {
      const show = state.show
      const parties = [...new Set([...show.partyIds, ...detected])].sort()
      if (parties.length > 100) throw new LineupServiceError('invalid_scope', 409)
      const visibleNow = new Set(detected)
      const exclusions = [...new Set([
        ...show.excludedPartyIds.filter(id => !visibleNow.has(id)), ...excluded,
      ])].sort()
      // Keep every party already in the show. Replacing the scope here would drop
      // orders without archiving, and a generation bump would pause 2.0.6.
      next = { ...state, revision: state.revision + 1, lastChangedAt: new Date(now).toISOString(),
        parserState: 'loading', parserReason: null,
        show: { ...show, partyIds: parties, excludedPartyIds: exclusions },
        revealEvents: (state.revealEvents ?? []).filter(event => !exclusions.includes(event.entryId.split(':')[0])) }
    }
    if (!isLineupState(next)) throw new LineupServiceError('invalid_scope', 409)
    try {
      await saveState(db, publisher.rep_id, state.revision, next, publisher.durableTokenId ?? undefined,
        {kind: 'configure', ...(upgradedRequest ? {claimId: proof!.claimId as string, epoch: proof!.epoch as number} : {}), generation:generation as number,...(controlRevision === undefined ? {} : {controlRevision}),
          ...(autoExcludedPartyIds.length ? {autoExcludedPartyIds} : {})})
      return {...sourceDescriptor(next, now), ...(upgradedRequest ? {configured: {applied: true as const, claimId: proof!.claimId as string,
        epoch: proof!.epoch as number, generation: next.show!.generation, partyIds: detected, excludedPartyIds: appliedExclusions,
          ...(autoExcludedPartyIds.length ? {autoExcludedPartyIds} : {})}} : {})}
    } catch (error) {
      if (!(error instanceof LineupServiceError) || error.code !== 'revision_conflict' || attempt === 2) throw error
    }
  }
  throw new LineupServiceError('revision_conflict', 409)
}

async function replayClaim(db: SupabaseClient, publisher: AuthenticatedPublisher, claimId: string, now: number, generation: number) {
  if (!publisher.durableTokenId) {
    const state = await readLineupState(db, publisher.rep_id)
    if (!state || state.publisher?.id !== publisher.id || state.publisher.claimId !== claimId
      || (state.show?.generation ?? 0) !== generation || Date.parse(state.publisher.leaseExpiresAt) <= now) {
      throw new LineupServiceError('publisher_conflict', 409)
    }
    return claimReceipt(state, now)
  }
  const { data, error } = await db.rpc('live_lineup_claim_receipt', { p_rep_id: publisher.rep_id, p_token_id: publisher.id, p_claim_id: claimId })
  if (error?.code === '28000') throw new LineupServiceError('unauthorized', 401)
  if (error) throw new LineupServiceError('lineup_unavailable')
  if (!Array.isArray(data) || data.length !== 1) throw new LineupServiceError('publisher_conflict', 409)
  const row = data[0]
  if (!row || row.rep_id !== publisher.rep_id || !isLineupState(row.state) || Number(row.revision) !== row.state.revision
    || row.state.publisher?.id !== publisher.id || row.state.publisher.claimId !== claimId
    || (row.state.show?.generation ?? 0) !== generation
    || Date.parse(row.state.publisher.leaseExpiresAt) <= now) throw new LineupServiceError('invalid_lineup_receipt')
  return claimReceipt(row.state, now)
}

export async function claimSource(db: SupabaseClient, token: string | null, claimId: unknown, now = Date.now(), generation: unknown = 0, capabilities?: unknown, diagnosticInput?: unknown) {
  const diagnostics = diagnosticInput === undefined ? undefined : parsePublisherDiagnostics(diagnosticInput)
  if (diagnostics === null) throw new LineupServiceError('invalid_payload', 400)
  if (!isClaimId(claimId)) throw new LineupServiceError('invalid_claim_id', 400)
  if (!Number.isSafeInteger(generation) || (generation as number) < 0) throw new LineupServiceError('invalid_payload', 400)
  const publisher = await authenticatePublisher(db, token, now)
  const state = await readLineupState(db, publisher.rep_id) ?? createLineupState()
  if (capabilities !== undefined && capabilities !== 'lineup-2.0.5') throw new LineupServiceError('invalid_payload', 400)
  if (state.publisher?.claimId === claimId && state.publisher.capabilities !== capabilities) throw new LineupServiceError('publisher_conflict', 409)
  const result = claimPublisher(state, publisher.id, state.revision, now, { claimId, generation: generation as number, ...(diagnostics ? {diagnostics} : {}), ...(capabilities ? {capabilities: 'lineup-2.0.5' as const} : {}) })
  if (!result.ok) throw new LineupServiceError(result.code, 409)
  if (result.state.revision === state.revision) return replayClaim(db, publisher, claimId, now, generation as number)
  try {
    await saveState(db, publisher.rep_id, state.revision, result.state, publisher.durableTokenId ?? undefined, {kind: 'claim'})
    return claimReceipt(result.state, now)
  } catch (error) {
    // Concurrent retries of the same attempt may lose the first-write CAS. Only the matching
    // atomic receipt can convert that conflict to success; another worker's nonce still conflicts.
    if (error instanceof LineupServiceError && error.code === 'revision_conflict') return replayClaim(db, publisher, claimId, now, generation as number)
    throw error
  }
}

export async function receiveSource(db: SupabaseClient, token: string | null, input: unknown, now = Date.now(), controlInput?:unknown) {
  const publisher = await authenticatePublisher(db, token, now)
  const controlRevision = controlRevisionOf(controlInput)
  // Tenant and publisher are never selected by untrusted body values.
  if (!input || typeof input !== 'object' || (input as { publisherId?: unknown }).publisherId !== publisher.id) throw new LineupServiceError('publisher_conflict', 409)
  const [state,control] = await Promise.all([readLineupState(db,publisher.rep_id),readLineupControl(db,publisher.rep_id)])
  if (!state) throw new LineupServiceError('lease_required', 409)
  // Bound authorized write rate across server instances; CAS below serializes racing packets.
  if (state.lastReceivedAt && now - Date.parse(state.lastReceivedAt) < 500) throw new LineupServiceError('rate_limited', 429)
  const result = applySourcePacket(state,input,now,Boolean(control?.run_id || control?.mode === 'stopped'))
  if (!result.ok) throw new LineupServiceError(result.code, result.code === 'invalid_payload' ? 400 : 409)
  const packet = input as import('./types').SourcePacket
  const acceptedOrderIds = packet.parserState === 'ready' ? [...packet.entries.map(entry=>entry.id),...packet.revealedIds] : undefined
  // A fresh show is the manual start-show commit: no publisher token, owner guard,
  // generation + 1. That is what lets live_lineup_commit archive the previous show.
  // A source commit carrying the token is rejected before the archive insert.
  if ((result.state.show?.generation ?? 0) !== (state.show?.generation ?? 0)) {
    await saveState(db, publisher.rep_id, state.revision, result.state, undefined, {kind: 'owner', requireFresh: false})
    throw new LineupServiceError('show_changed', 409)
  }
  await saveState(db, publisher.rep_id, state.revision, result.state, publisher.durableTokenId ?? undefined,
    {kind: 'source', claimId: packet.claimId, epoch: packet.epoch, generation: packet.generation ?? 0, observationTime: packet.observation?.serverTime,
      ...(controlRevision === undefined ? {} : {controlRevision}),
      ...(acceptedOrderIds ? {acceptedOrderIds} : {}),
      ...(result.state.parserState === 'invalid' && state.publisher?.capabilities === 'lineup-2.0.5' ? {renewInvalidLease: true} : {})})
  return { ok: true, revision: result.state.revision, acceptedSequence: result.state.publisher!.lastSequence, serverTime: new Date(now).toISOString(), leaseExpiresAt: result.state.publisher!.leaseExpiresAt,
    ...lineupFreshness(result.state, now) }
}
