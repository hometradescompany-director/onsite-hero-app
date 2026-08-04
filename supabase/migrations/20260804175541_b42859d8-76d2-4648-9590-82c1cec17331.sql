CREATE TABLE public.device_alert_rules (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 120),
  enabled BOOLEAN NOT NULL DEFAULT true,
  trigger TEXT NOT NULL CHECK (trigger IN ('silent','stale_persisting')),
  kind TEXT CHECK (kind IN ('sensor','wearable','ar_glasses','mobile','tablet','desktop','other','unknown')),
  min_duration_seconds INTEGER NOT NULL DEFAULT 0 CHECK (min_duration_seconds BETWEEN 0 AND 2592000),
  min_overdue_factor NUMERIC CHECK (min_overdue_factor IS NULL OR (min_overdue_factor >= 1 AND min_overdue_factor <= 100000)),
  subscriber_user_ids UUID[] NOT NULL DEFAULT '{}'::uuid[] CHECK (array_length(subscriber_user_ids, 1) BETWEEN 1 AND 50),
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.device_alert_rules TO authenticated;
GRANT ALL ON public.device_alert_rules TO service_role;

ALTER TABLE public.device_alert_rules ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Staff can view device alert rules"
ON public.device_alert_rules FOR SELECT TO authenticated
USING (public.is_staff(auth.uid()));

CREATE POLICY "Admins manage device alert rules"
ON public.device_alert_rules FOR ALL TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'owner'))
WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'owner'));

CREATE INDEX device_alert_rules_enabled_idx ON public.device_alert_rules (enabled, trigger);

CREATE TRIGGER device_alert_rules_set_updated_at
BEFORE UPDATE ON public.device_alert_rules
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();