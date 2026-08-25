CREATE TABLE public.github_watch_schedules (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  focus_account text NOT NULL UNIQUE,
  enabled boolean NOT NULL DEFAULT true,
  interval_minutes integer NOT NULL DEFAULT 360 CHECK (interval_minutes >= 15 AND interval_minutes <= 10080),
  created_by uuid REFERENCES auth.users,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_run_at timestamptz,
  last_run_status text,
  last_fingerprint jsonb
);

CREATE TABLE public.github_watch_observations (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  schedule_id uuid NOT NULL REFERENCES public.github_watch_schedules(id) ON DELETE CASCADE,
  observed_at timestamptz NOT NULL DEFAULT now(),
  trigger text NOT NULL DEFAULT 'schedule',
  status text NOT NULL,
  fingerprint jsonb NOT NULL,
  changed boolean NOT NULL DEFAULT false
);

CREATE TABLE public.github_watch_alerts (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  schedule_id uuid NOT NULL REFERENCES public.github_watch_schedules(id) ON DELETE CASCADE,
  observation_id uuid REFERENCES public.github_watch_observations(id) ON DELETE SET NULL,
  raised_at timestamptz NOT NULL DEFAULT now(),
  kind text NOT NULL,
  severity text NOT NULL DEFAULT 'attention',
  title text NOT NULL,
  detail text NOT NULL,
  previous_value text,
  current_value text,
  acknowledged_at timestamptz,
  acknowledged_by uuid REFERENCES auth.users
);

GRANT ALL ON public.github_watch_schedules TO service_role;
GRANT ALL ON public.github_watch_observations TO service_role;
GRANT ALL ON public.github_watch_alerts TO service_role;

ALTER TABLE public.github_watch_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.github_watch_observations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.github_watch_alerts ENABLE ROW LEVEL SECURITY;

CREATE INDEX github_watch_observations_schedule_idx ON public.github_watch_observations (schedule_id, observed_at DESC);
CREATE INDEX github_watch_alerts_schedule_idx ON public.github_watch_alerts (schedule_id, raised_at DESC);