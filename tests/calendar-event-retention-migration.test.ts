import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { expect, it } from 'vitest'

it('completes only past-grace scheduled shows, purges expired history, and is safe to rerun', { timeout: 30_000 }, async () => {
  const migrations = [
    '20261128172948_calendar_event_completion_and_retention.sql',
    '20261128180540_calendar_event_retention_start_cutoff.sql',
  ]
  const db = new PGlite()
  try {
    await db.exec(`
      CREATE ROLE anon;
      CREATE ROLE authenticated;
      CREATE ROLE service_role;
      ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO anon, authenticated, service_role;
      CREATE TYPE event_status AS ENUM ('scheduled', 'live', 'completed', 'cancelled');
      CREATE TABLE calendar_events (
        id text PRIMARY KEY,
        status event_status NOT NULL,
        event_time timestamptz NOT NULL,
        duration_minutes integer,
        recurrence_group_id text,
        updated_at timestamptz NOT NULL DEFAULT now() - interval '1 day'
      );
    `)
    for (const migration of migrations) {
      await db.exec(readFileSync(`supabase/migrations/${migration}`, 'utf8'))
    }

    await db.transaction(async (tx) => {
      await tx.exec(`
        SET LOCAL timezone = 'America/New_York';
        INSERT INTO calendar_events (id, status, event_time, duration_minutes, recurrence_group_id) VALUES
          ('past-grace', 'scheduled', now() - interval '91 minutes', NULL, 'series'),
          ('in-grace', 'scheduled', now() - interval '74 minutes', 45, NULL),
          ('cutoff-grace', 'scheduled', now() - interval '90 minutes', NULL, NULL),
          ('future-night', 'scheduled', now() + interval '1 day', 60, 'series'),
          ('old-backlog', 'scheduled', now() - interval '2200 hours', 60, 'series'),
          ('old-live', 'live', now() - interval '2200 hours', 60, NULL),
          ('old-completed', 'completed', now() - interval '2200 hours', NULL, NULL),
          ('old-cancelled', 'cancelled', now() - interval '2200 hours', 60, NULL),
          ('old-zero-duration', 'cancelled', now() - interval '2400 hours', 0, NULL),
          ('recent-cancelled', 'cancelled', now() - interval '2 days', 60, NULL),
          ('negative-duration', 'cancelled', now() - interval '2159 hours', -120, NULL),
          ('zero-at-cutoff', 'cancelled', now() - interval '2160 hours', 0, NULL),
          ('cutoff-retention', 'completed', now() - interval '2161 hours', NULL, NULL),
          ('future-cancelled', 'cancelled', now() + interval '1 day', 60, NULL);
      `)

      const call = 'SELECT * FROM public.complete_and_purge_past_calendar_events()'
      expect((await tx.query(call)).rows).toEqual([{ completed_count: 2, deleted_count: 4 }])
      const remaining = await tx.query(`
        SELECT id, status, updated_at = now() AS updated
        FROM calendar_events ORDER BY id
      `)
      expect(remaining.rows).toEqual([
        { id: 'cutoff-grace', status: 'scheduled', updated: false },
        { id: 'cutoff-retention', status: 'completed', updated: false },
        { id: 'future-cancelled', status: 'cancelled', updated: false },
        { id: 'future-night', status: 'scheduled', updated: false },
        { id: 'in-grace', status: 'scheduled', updated: false },
        { id: 'negative-duration', status: 'cancelled', updated: false },
        { id: 'old-live', status: 'live', updated: false },
        { id: 'past-grace', status: 'completed', updated: true },
        { id: 'recent-cancelled', status: 'cancelled', updated: false },
        { id: 'zero-at-cutoff', status: 'cancelled', updated: false },
      ])
      expect((await tx.query(call)).rows).toEqual([{ completed_count: 0, deleted_count: 0 }])
    })

    const grants = await db.query(`
      SELECT role
      FROM unnest(ARRAY['anon', 'authenticated', 'service_role']) AS role
      WHERE has_function_privilege(role, 'public.complete_and_purge_past_calendar_events()', 'EXECUTE')
    `)
    expect(grants.rows).toEqual([])
  } finally {
    await db.close()
  }
})
