-- M3. Run separately after Louis approves M3 by name. This is not a migration.
BEGIN;

-- The transaction's cutoff remains fixed across the before count, update, and after count.
SELECT count(*) AS before_eligible
FROM public.calendar_events
WHERE status = 'scheduled'
  AND event_time + make_interval(mins => coalesce(duration_minutes, 60)) < now();

WITH updated AS (
  UPDATE public.calendar_events
  SET status = 'completed', updated_at = now()
  WHERE status = 'scheduled'
    AND event_time + make_interval(mins => coalesce(duration_minutes, 60)) < now()
  RETURNING id
)
SELECT count(*) AS marked_done FROM updated;

SELECT count(*) AS after_eligible
FROM public.calendar_events
WHERE status = 'scheduled'
  AND event_time + make_interval(mins => coalesce(duration_minutes, 60)) < now();

COMMIT;
