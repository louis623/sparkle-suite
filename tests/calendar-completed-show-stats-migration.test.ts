import { readFileSync, readdirSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { expect, it } from 'vitest'

const migrations = 'supabase/migrations'
const statsMigration = readdirSync(migrations).find((file) => file.endsWith('_calendar_completed_show_stats.sql'))!
const rep = '00000000-0000-4000-8000-000000000001'
const otherRep = '00000000-0000-4000-8000-000000000002'
const user = '00000000-0000-4000-8000-000000000003'
const backfilled = '00000000-0000-4000-8000-000000000010'
const pastScheduled = '00000000-0000-4000-8000-000000000011'
const manuallyCompleted = '00000000-0000-4000-8000-000000000012'
const otherShow = '00000000-0000-4000-8000-000000000013'
const newShow = '00000000-0000-4000-8000-000000000014'

it('backfills and counts each completed show once, even across retention purges', { timeout: 30_000 }, async () => {
  const db = new PGlite()
  try {
    await db.exec(`
      CREATE ROLE anon;
      CREATE ROLE authenticated;
      CREATE ROLE service_role;
      CREATE SCHEMA auth;
      CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE
        AS $$ SELECT current_setting('request.jwt.claim.sub')::uuid $$;
      GRANT USAGE ON SCHEMA auth TO authenticated;
      CREATE TABLE reps (id uuid PRIMARY KEY, auth_user_id uuid);
      GRANT SELECT ON reps TO authenticated;
      CREATE TYPE event_status AS ENUM ('scheduled', 'live', 'completed', 'cancelled');
      CREATE TABLE calendar_events (
        id uuid PRIMARY KEY, rep_id uuid NOT NULL REFERENCES reps(id),
        status event_status, event_time timestamptz NOT NULL,
        duration_minutes integer, updated_at timestamptz DEFAULT now()
      );
      INSERT INTO reps VALUES ('${rep}', '${user}'), ('${otherRep}', NULL);
      INSERT INTO calendar_events (id, rep_id, status, event_time) VALUES
        ('${backfilled}', '${rep}', 'completed', now() - interval '100 days'),
        ('${pastScheduled}', '${rep}', 'scheduled', now() - interval '100 days'),
        ('${manuallyCompleted}', '${rep}', 'live', now()),
        ('${otherShow}', '${otherRep}', 'completed', now());
      GRANT SELECT, UPDATE ON calendar_events TO authenticated;
    `)
    for (const file of ['20261128180540_calendar_event_retention_start_cutoff.sql', statsMigration]) {
      await db.exec(readFileSync(`${migrations}/${file}`, 'utf8'))
    }
    const count = async () => (await db.query(
      'SELECT completed_shows_all_time AS total FROM rep_show_stats WHERE rep_id = $1', [rep],
    )).rows
    expect(await count()).toEqual([{ total: 1 }])

    await db.transaction(async (tx) => {
      await tx.exec(`
        SET LOCAL ROLE authenticated;
        SET LOCAL request.jwt.claim.sub = '${user}';
        UPDATE calendar_events SET status = 'completed' WHERE id = '${manuallyCompleted}';
        UPDATE calendar_events SET status = 'completed' WHERE id = '${manuallyCompleted}';
        UPDATE calendar_events SET status = 'live' WHERE id = '${manuallyCompleted}';
        UPDATE calendar_events SET status = 'completed' WHERE id = '${manuallyCompleted}';
      `)
      expect((await tx.query('SELECT rep_id, completed_shows_all_time AS total FROM rep_show_stats')).rows)
        .toEqual([{ rep_id: rep, total: 2 }])
    })

    const retention = 'SELECT * FROM public.complete_and_purge_past_calendar_events()'
    expect((await db.query(retention)).rows).toEqual([{ completed_count: 1, deleted_count: 2 }])
    expect((await db.query(retention)).rows).toEqual([{ completed_count: 0, deleted_count: 0 }])
    expect(await count()).toEqual([{ total: 3 }])

    await db.query(`INSERT INTO calendar_events (id, rep_id, status, event_time)
      VALUES ($1, $2, 'completed', now())`, [pastScheduled, rep])
    expect(await count()).toEqual([{ total: 3 }])

    await db.exec(`
      BEGIN;
      INSERT INTO calendar_events (id, rep_id, status, event_time)
      VALUES ('${newShow}', '${rep}', 'completed', now());
      ROLLBACK;
    `)
    expect(await count()).toEqual([{ total: 3 }])
    await db.query(`INSERT INTO calendar_events (id, rep_id, status, event_time)
      VALUES ($1, $2, 'completed', now())`, [newShow, rep])
    expect(await count()).toEqual([{ total: 4 }])
  } finally {
    await db.close()
  }
})
