-- Enforce the 90-day start-time cutoff even when a legacy show has an invalid duration.
CREATE OR REPLACE FUNCTION public.complete_and_purge_past_calendar_events()
RETURNS TABLE(completed_count bigint, deleted_count bigint)
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
SET timezone = 'UTC'
AS $$
DECLARE
  run_at constant timestamptz := now();
BEGIN
  UPDATE public.calendar_events
  SET status = 'completed',
      updated_at = greatest(run_at, updated_at + interval '1 millisecond')
  WHERE status = 'scheduled'
    AND event_time < run_at
    AND event_time + make_interval(mins => coalesce(duration_minutes, 60)) + interval '30 minutes' < run_at;
  GET DIAGNOSTICS completed_count = ROW_COUNT;

  DELETE FROM public.calendar_events
  WHERE status IN ('completed', 'cancelled')
    AND event_time < run_at - interval '90 days'
    AND event_time + make_interval(mins => coalesce(duration_minutes, 60)) < run_at - interval '90 days';
  GET DIAGNOSTICS deleted_count = ROW_COUNT;

  RETURN NEXT;
END;
$$;

REVOKE ALL ON FUNCTION public.complete_and_purge_past_calendar_events()
  FROM PUBLIC, anon, authenticated, service_role;
