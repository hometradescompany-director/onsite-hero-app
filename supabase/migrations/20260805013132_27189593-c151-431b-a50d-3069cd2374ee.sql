CREATE TABLE public.denial_alert_subscriptions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 120),
  enabled BOOLEAN NOT NULL DEFAULT true,
  node_id TEXT NOT NULL CHECK (length(btrim(node_id)) BETWEEN 1 AND 200),
  node_label TEXT NOT NULL DEFAULT '' CHECK (length(node_label) <= 200),
  subjects TEXT[] NOT NULL DEFAULT '{}'::text[] CHECK (array_length(subjects, 1) IS NULL OR array_length(subjects, 1) <= 60),
  prefixes TEXT[] NOT NULL DEFAULT '{}'::text[] CHECK (array_length(prefixes, 1) IS NULL OR array_length(prefixes, 1) <= 40),
  domains TEXT[] NOT NULL DEFAULT '{}'::text[] CHECK (array_length(domains, 1) IS NULL OR array_length(domains, 1) <= 20),
  source TEXT CHECK (source IS NULL OR source IN ('gateway','permission')),
  stage TEXT CHECK (stage IS NULL OR length(stage) <= 120),
  threshold_count INTEGER NOT NULL DEFAULT 1 CHECK (threshold_count BETWEEN 1 AND 1000),
  window_minutes INTEGER NOT NULL DEFAULT 15 CHECK (window_minutes BETWEEN 1 AND 10080),
  subscriber_user_ids UUID[] NOT NULL DEFAULT '{}'::uuid[] CHECK (array_length(subscriber_user_ids, 1) BETWEEN 1 AND 50),
  last_raised_at TIMESTAMPTZ,
  last_dedup_key TEXT,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.denial_alert_subscriptions TO authenticated;
GRANT ALL ON public.denial_alert_subscriptions TO service_role;

ALTER TABLE public.denial_alert_subscriptions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Staff can view denial alert subscriptions"
ON public.denial_alert_subscriptions FOR SELECT TO authenticated
USING (public.is_staff(auth.uid()));

CREATE POLICY "Admins manage denial alert subscriptions"
ON public.denial_alert_subscriptions FOR ALL TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'owner'))
WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'owner'));

CREATE INDEX denial_alert_subscriptions_enabled_idx ON public.denial_alert_subscriptions (enabled, node_id);

CREATE TRIGGER denial_alert_subscriptions_set_updated_at
BEFORE UPDATE ON public.denial_alert_subscriptions
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();