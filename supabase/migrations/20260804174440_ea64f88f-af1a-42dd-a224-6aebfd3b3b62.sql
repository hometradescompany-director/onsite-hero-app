CREATE TABLE public.device_liveness_policies (
  kind text PRIMARY KEY,
  expected_interval_seconds integer NOT NULL,
  idle_factor numeric NOT NULL,
  stale_factor numeric NOT NULL,
  updated_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT device_liveness_policies_kind_valid CHECK (kind IN ('mobile','tablet','sensor','wearable','ar_glasses','desktop','other','unknown')),
  CONSTRAINT device_liveness_policies_interval_range CHECK (expected_interval_seconds >= 30 AND expected_interval_seconds <= 604800),
  CONSTRAINT device_liveness_policies_idle_range CHECK (idle_factor > 1 AND idle_factor <= 1000),
  CONSTRAINT device_liveness_policies_stale_range CHECK (stale_factor > 1 AND stale_factor <= 10000),
  CONSTRAINT device_liveness_policies_ordering CHECK (stale_factor > idle_factor)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.device_liveness_policies TO authenticated;
GRANT ALL ON public.device_liveness_policies TO service_role;

ALTER TABLE public.device_liveness_policies ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Staff can read liveness policies"
  ON public.device_liveness_policies FOR SELECT TO authenticated
  USING (public.is_staff(auth.uid()));

CREATE POLICY "Admins manage liveness policies"
  ON public.device_liveness_policies FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'owner'))
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'owner'));

CREATE TRIGGER device_liveness_policies_touch
  BEFORE UPDATE ON public.device_liveness_policies
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();