-- Run on Live only after Louis approves M4 by name and reviews the first-run counts.
-- The migration and pg_cron must already be installed. Run as the database job owner.
SELECT cron.schedule(
  'complete-and-purge-past-calendar-events',
  '*/15 * * * *',
  $job$SELECT * FROM public.complete_and_purge_past_calendar_events();$job$
);
