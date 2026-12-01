-- M5: postcard choices are independent of the saved card and flyer design.
CREATE TABLE public.rep_postcard_profiles (
  rep_id uuid PRIMARY KEY REFERENCES public.reps(id) ON DELETE CASCADE,
  thank_you_front boolean NOT NULL DEFAULT false,
  show_profile_photo boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.rep_postcard_profiles ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.rep_postcard_profiles FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.rep_postcard_profiles TO authenticated;
CREATE POLICY rep_postcard_profiles_own ON public.rep_postcard_profiles
  FOR ALL TO authenticated USING (rep_id = (SELECT id FROM public.reps WHERE auth_user_id = auth.uid()))
  WITH CHECK (rep_id = (SELECT id FROM public.reps WHERE auth_user_id = auth.uid()));
NOTIFY pgrst, 'reload schema';
