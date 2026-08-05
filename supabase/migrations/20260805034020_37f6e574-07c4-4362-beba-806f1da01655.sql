CREATE TABLE public.cloud_integrations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  service_key text NOT NULL UNIQUE,
  provider text NOT NULL DEFAULT 'google_cloud',
  project_id text,
  region text,
  enabled boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'not_configured',
  auth_method text NOT NULL DEFAULT 'none',
  service_account_email text,
  permission_scope text NOT NULL DEFAULT 'read',
  monthly_budget_aud numeric(12,2) NOT NULL DEFAULT 0,
  estimated_month_spend_aud numeric(12,4) NOT NULL DEFAULT 0,
  human_approval_required boolean NOT NULL DEFAULT true,
  last_test_at timestamptz,
  last_success_at timestamptz,
  last_error text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.cloud_integrations TO authenticated;
GRANT ALL ON public.cloud_integrations TO service_role;
ALTER TABLE public.cloud_integrations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "cloud_integrations_admin_all" ON public.cloud_integrations
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'owner'))
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'owner'));

CREATE TRIGGER cloud_integrations_touch
  BEFORE UPDATE ON public.cloud_integrations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


CREATE TABLE public.cloud_budget_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  singleton boolean NOT NULL DEFAULT true UNIQUE,
  promotional_credit_aud numeric(12,2) NOT NULL DEFAULT 0,
  promotional_credit_expires_on date,
  daily_budget_aud numeric(12,2) NOT NULL DEFAULT 5,
  monthly_budget_aud numeric(12,2) NOT NULL DEFAULT 60,
  vertex_per_request_ceiling_aud numeric(12,4) NOT NULL DEFAULT 0.25,
  bigquery_max_bytes_billed bigint NOT NULL DEFAULT 1073741824,
  cloud_run_max_instances integer NOT NULL DEFAULT 2,
  storage_ceiling_gb integer NOT NULL DEFAULT 20,
  human_approval_threshold_aud numeric(12,2) NOT NULL DEFAULT 1,
  emergency_disable boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT cloud_budget_settings_singleton CHECK (singleton)
);

GRANT SELECT, INSERT, UPDATE ON public.cloud_budget_settings TO authenticated;
GRANT ALL ON public.cloud_budget_settings TO service_role;
ALTER TABLE public.cloud_budget_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "cloud_budget_settings_admin_all" ON public.cloud_budget_settings
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'owner'))
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'owner'));

CREATE TRIGGER cloud_budget_settings_touch
  BEFORE UPDATE ON public.cloud_budget_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

INSERT INTO public.cloud_budget_settings (singleton) VALUES (true);


CREATE TABLE public.cloud_health_checks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  service_key text NOT NULL,
  ok boolean NOT NULL,
  latency_ms integer,
  detail text,
  error_code text,
  checked_by uuid,
  checked_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX cloud_health_checks_service_idx
  ON public.cloud_health_checks (service_key, checked_at DESC);

GRANT SELECT, INSERT ON public.cloud_health_checks TO authenticated;
GRANT ALL ON public.cloud_health_checks TO service_role;
ALTER TABLE public.cloud_health_checks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "cloud_health_checks_admin_all" ON public.cloud_health_checks
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'owner'))
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'owner'));


CREATE TABLE public.cloud_usage_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  service_key text NOT NULL,
  provider text NOT NULL DEFAULT 'google_cloud',
  purpose text NOT NULL,
  model text,
  mission_id uuid,
  actor_user_id uuid,
  input_tokens integer NOT NULL DEFAULT 0,
  output_tokens integer NOT NULL DEFAULT 0,
  bytes_processed bigint NOT NULL DEFAULT 0,
  estimated_cost_aud numeric(12,6) NOT NULL DEFAULT 0,
  latency_ms integer,
  success boolean NOT NULL DEFAULT true,
  error_code text,
  occurred_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX cloud_usage_events_occurred_idx
  ON public.cloud_usage_events (occurred_at DESC);
CREATE INDEX cloud_usage_events_service_idx
  ON public.cloud_usage_events (service_key, occurred_at DESC);

GRANT SELECT, INSERT ON public.cloud_usage_events TO authenticated;
GRANT ALL ON public.cloud_usage_events TO service_role;
ALTER TABLE public.cloud_usage_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "cloud_usage_events_admin_all" ON public.cloud_usage_events
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'owner'))
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'owner'));