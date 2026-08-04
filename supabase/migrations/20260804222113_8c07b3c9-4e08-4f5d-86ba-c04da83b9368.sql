CREATE TABLE public.steward_oath_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  version INTEGER NOT NULL UNIQUE,
  title TEXT NOT NULL,
  oath_text TEXT NOT NULL,
  media_link TEXT,
  is_active BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE TABLE public.steward_observation_kinds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_name TEXT NOT NULL UNIQUE,
  description TEXT,
  weight NUMERIC(8,3) NOT NULL DEFAULT 1,
  window_days INTEGER,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE TABLE public.steward_observations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  event_name TEXT NOT NULL,
  event_id TEXT,
  occurred_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  score_value NUMERIC(8,3) NOT NULL DEFAULT 0,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE TABLE public.steward_thresholds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  standing TEXT NOT NULL UNIQUE CHECK (standing IN ('candidate','aspirant','steward','elder')),
  min_score NUMERIC(8,3) NOT NULL DEFAULT 0,
  description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE TABLE public.steward_standing (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  standing TEXT NOT NULL CHECK (standing IN ('candidate','aspirant','steward','elder','renounced')),
  score NUMERIC(8,3) NOT NULL DEFAULT 0,
  oath_version_id UUID REFERENCES public.steward_oath_versions(id),
  oath_acknowledged_at TIMESTAMP WITH TIME ZONE,
  inducted_at TIMESTAMP WITH TIME ZONE,
  inducted_by UUID REFERENCES auth.users(id),
  revoked_at TIMESTAMP WITH TIME ZONE,
  revoked_by UUID REFERENCES auth.users(id),
  reason TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE (user_id)
);

GRANT SELECT ON public.steward_oath_versions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.steward_oath_versions TO authenticated;
GRANT ALL ON public.steward_oath_versions TO service_role;

GRANT SELECT ON public.steward_observation_kinds TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.steward_observation_kinds TO authenticated;
GRANT ALL ON public.steward_observation_kinds TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.steward_observations TO authenticated;
GRANT ALL ON public.steward_observations TO service_role;

GRANT SELECT ON public.steward_thresholds TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.steward_thresholds TO authenticated;
GRANT ALL ON public.steward_thresholds TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.steward_standing TO authenticated;
GRANT ALL ON public.steward_standing TO service_role;

ALTER TABLE public.steward_oath_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.steward_observation_kinds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.steward_observations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.steward_thresholds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.steward_standing ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Oath versions readable by authenticated" ON public.steward_oath_versions FOR SELECT TO authenticated USING (true);
CREATE POLICY "Oath versions managed by admin or owner" ON public.steward_oath_versions FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'owner')) WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'owner'));

CREATE POLICY "Observation kinds readable by authenticated" ON public.steward_observation_kinds FOR SELECT TO authenticated USING (true);
CREATE POLICY "Observation kinds managed by admin or owner" ON public.steward_observation_kinds FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'owner')) WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'owner'));

CREATE POLICY "Observations readable by owner or admin" ON public.steward_observations FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'owner'));
CREATE POLICY "Observations managed by admin or owner" ON public.steward_observations FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'owner')) WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'owner'));

CREATE POLICY "Thresholds readable by authenticated" ON public.steward_thresholds FOR SELECT TO authenticated USING (true);
CREATE POLICY "Thresholds managed by admin or owner" ON public.steward_thresholds FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'owner')) WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'owner'));

CREATE POLICY "Standing readable by owner or admin" ON public.steward_standing FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'owner'));
CREATE POLICY "Standing managed by admin or owner" ON public.steward_standing FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'owner')) WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'owner'));

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER steward_oath_versions_updated_at BEFORE UPDATE ON public.steward_oath_versions FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER steward_observation_kinds_updated_at BEFORE UPDATE ON public.steward_observation_kinds FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER steward_thresholds_updated_at BEFORE UPDATE ON public.steward_thresholds FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER steward_standing_updated_at BEFORE UPDATE ON public.steward_standing FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

INSERT INTO public.steward_oath_versions (version, title, oath_text, media_link, is_active) VALUES (
  1,
  'If—',
  'If you can keep your head when all about you
Are losing theirs and blaming it on you,
If you can trust yourself when all men doubt you,
But make allowance for their doubting too;
If you can wait and not be tired by waiting,
Or being lied about, don''t deal in lies,
Or being hated, don''t give way to hating,
And yet don''t look too good, nor talk too wise:

If you can dream—and not make dreams your master;
If you can think—and not make thoughts your aim;
If you can meet with Triumph and Disaster
And treat those two impostors just the same;
If you can bear to hear the truth you''ve spoken
Twisted by knaves to make a trap for fools,
Or watch the things you gave your life to, broken,
And stoop and build ''em up with worn-out tools:

If you can make one heap of all your winnings
And risk it on one turn of pitch-and-toss,
And lose, and start again at your beginnings
And never breathe a word about your loss;
If you can force your heart and nerve and sinew
To serve your turn long after they are gone,
And so hold on when there is nothing in you
Except the Will which says to them: ''Hold on!''

If you can talk with crowds and keep your virtue,
Or walk with Kings—nor lose the common touch,
If neither foes nor loving friends can hurt you,
If all men count with you, but none too much;
If you can fill the unforgiving minute
With sixty seconds'' worth of distance run,
Yours is the Earth and everything that''s in it,
And—which is more—you''ll be a Man, my son!',
  'https://www.youtube.com/results?search_query=michael+caine+reads+if+kipling',
  true
);

INSERT INTO public.steward_observation_kinds (event_name, description, weight, window_days, is_active) VALUES
  ('job.completed', 'Completed a job', 5, 365, true),
  ('quote.accepted', 'Customer accepted a quote', 3, 365, true),
  ('constitution.check_passed', 'Passed a constitutional restraint check', 4, 180, true),
  ('permission.approval_granted', 'Reviewed and approved a high-impact action', 2, 180, true),
  ('customer.respected', 'De-escalated or respected a customer interaction', 3, 180, true);

INSERT INTO public.steward_thresholds (standing, min_score, description, is_active) VALUES
  ('candidate', 10, 'Atlas suggests review for steward candidacy', true),
  ('aspirant', 10, 'Acknowledged the oath and awaits induction', true),
  ('steward', 25, 'Ready for human induction as steward', true),
  ('elder', 75, 'Long-tenured steward eligible to witness others', true);