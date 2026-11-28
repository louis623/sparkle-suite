-- Keep the backfill and trigger installation in one transaction so no completion is missed.
BEGIN;

LOCK TABLE public.calendar_events IN SHARE ROW EXCLUSIVE MODE;

CREATE TABLE public.rep_show_stats (
  rep_id uuid PRIMARY KEY REFERENCES public.reps(id) ON DELETE CASCADE,
  completed_shows_all_time bigint NOT NULL CHECK (completed_shows_all_time >= 0)
);

ALTER TABLE public.rep_show_stats ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.rep_show_stats FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.rep_show_stats TO authenticated, service_role;

CREATE POLICY "Reps read their own show stats" ON public.rep_show_stats
  FOR SELECT TO authenticated
  USING (rep_id IN (SELECT id FROM public.reps WHERE auth_user_id = (SELECT auth.uid())));

CREATE SCHEMA IF NOT EXISTS private;

-- Retain only a deduplication key and its owner after the show itself is purged.
CREATE TABLE private.calendar_show_completions (
  show_id uuid PRIMARY KEY,
  rep_id uuid NOT NULL REFERENCES public.reps(id) ON DELETE CASCADE
);
CREATE INDEX calendar_show_completions_rep_idx ON private.calendar_show_completions (rep_id);
ALTER TABLE private.calendar_show_completions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.calendar_show_completions FROM PUBLIC, anon, authenticated, service_role;

INSERT INTO private.calendar_show_completions (show_id, rep_id)
SELECT id, rep_id FROM public.calendar_events WHERE status = 'completed';

INSERT INTO public.rep_show_stats (rep_id, completed_shows_all_time)
SELECT rep_id, count(*) FROM private.calendar_show_completions GROUP BY rep_id;

CREATE FUNCTION private.count_completed_calendar_show()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO private.calendar_show_completions (show_id, rep_id)
  VALUES (NEW.id, NEW.rep_id)
  ON CONFLICT (show_id) DO NOTHING;

  IF FOUND THEN
    INSERT INTO public.rep_show_stats AS stats (rep_id, completed_shows_all_time)
    VALUES (NEW.rep_id, 1)
    ON CONFLICT (rep_id) DO UPDATE
    SET completed_shows_all_time = stats.completed_shows_all_time + 1;
  END IF;

  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION private.count_completed_calendar_show() FROM PUBLIC, anon, authenticated, service_role;

CREATE TRIGGER count_calendar_show_completion_on_insert
  AFTER INSERT ON public.calendar_events
  FOR EACH ROW WHEN (NEW.status = 'completed')
  EXECUTE FUNCTION private.count_completed_calendar_show();

CREATE TRIGGER count_calendar_show_completion_on_status_change
  AFTER UPDATE ON public.calendar_events
  FOR EACH ROW WHEN (NEW.status = 'completed' AND OLD.status IS DISTINCT FROM NEW.status)
  EXECUTE FUNCTION private.count_completed_calendar_show();

COMMIT;
