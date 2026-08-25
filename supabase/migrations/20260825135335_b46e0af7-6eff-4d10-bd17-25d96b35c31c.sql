-- Diamond — governed security validation. Activation of the deferred seed.
CREATE TABLE IF NOT EXISTS public.diamond_targets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  label text NOT NULL,
  include_hosts text[] NOT NULL DEFAULT '{}',
  exclude_hosts text[] NOT NULL DEFAULT '{}',
  include_paths text[] NOT NULL DEFAULT '{}',
  exclude_paths text[] NOT NULL DEFAULT '{}',
  enabled boolean NOT NULL DEFAULT true,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.diamond_targets TO authenticated;
GRANT ALL ON public.diamond_targets TO service_role;
ALTER TABLE public.diamond_targets ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "diamond targets staff read" ON public.diamond_targets;
CREATE POLICY "diamond targets staff read" ON public.diamond_targets
  FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));

CREATE TABLE IF NOT EXISTS public.diamond_attestations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  target_id uuid NOT NULL REFERENCES public.diamond_targets(id) ON DELETE CASCADE,
  basis text NOT NULL,
  statement text NOT NULL,
  attested_by uuid NOT NULL,
  attested_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  revoked_by uuid
);
CREATE INDEX IF NOT EXISTS diamond_attestations_target_idx ON public.diamond_attestations (target_id, expires_at DESC);
GRANT SELECT ON public.diamond_attestations TO authenticated;
GRANT ALL ON public.diamond_attestations TO service_role;
ALTER TABLE public.diamond_attestations ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "diamond attestations staff read" ON public.diamond_attestations;
CREATE POLICY "diamond attestations staff read" ON public.diamond_attestations
  FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));

CREATE TABLE IF NOT EXISTS public.diamond_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  target_id uuid NOT NULL REFERENCES public.diamond_targets(id) ON DELETE CASCADE,
  operator_id uuid NOT NULL,
  agent_id text NOT NULL,
  tier text NOT NULL,
  status text NOT NULL DEFAULT 'running',
  reason text NOT NULL,
  envelope jsonb NOT NULL DEFAULT '{}'::jsonb,
  requests_issued integer NOT NULL DEFAULT 0,
  abort_reason text,
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz
);
CREATE INDEX IF NOT EXISTS diamond_runs_target_idx ON public.diamond_runs (target_id, started_at DESC);
GRANT SELECT ON public.diamond_runs TO authenticated;
GRANT ALL ON public.diamond_runs TO service_role;
ALTER TABLE public.diamond_runs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "diamond runs staff read" ON public.diamond_runs;
CREATE POLICY "diamond runs staff read" ON public.diamond_runs
  FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));

CREATE TABLE IF NOT EXISTS public.diamond_probe_results (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id uuid NOT NULL REFERENCES public.diamond_runs(id) ON DELETE CASCADE,
  probe_id text NOT NULL,
  outcome text NOT NULL,
  observation text NOT NULL,
  method text NOT NULL,
  status_code integer,
  absence_kind text,
  duration_ms integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS diamond_probe_results_run_idx ON public.diamond_probe_results (run_id);
GRANT SELECT ON public.diamond_probe_results TO authenticated;
GRANT ALL ON public.diamond_probe_results TO service_role;
ALTER TABLE public.diamond_probe_results ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "diamond results staff read" ON public.diamond_probe_results;
CREATE POLICY "diamond results staff read" ON public.diamond_probe_results
  FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));

CREATE TABLE IF NOT EXISTS public.diamond_findings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id uuid NOT NULL REFERENCES public.diamond_runs(id) ON DELETE CASCADE,
  target_id uuid NOT NULL REFERENCES public.diamond_targets(id) ON DELETE CASCADE,
  probe_id text NOT NULL,
  standing text NOT NULL DEFAULT 'observation',
  severity text NOT NULL DEFAULT 'info',
  confidence numeric NOT NULL DEFAULT 0.3,
  title text NOT NULL,
  observation text NOT NULL,
  remediation text NOT NULL,
  reproduction text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS diamond_findings_target_idx ON public.diamond_findings (target_id, created_at DESC);
GRANT SELECT ON public.diamond_findings TO authenticated;
GRANT ALL ON public.diamond_findings TO service_role;
ALTER TABLE public.diamond_findings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "diamond findings staff read" ON public.diamond_findings;
CREATE POLICY "diamond findings staff read" ON public.diamond_findings
  FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));

CREATE TABLE IF NOT EXISTS public.diamond_remediation_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  finding_id uuid NOT NULL REFERENCES public.diamond_findings(id) ON DELETE CASCADE,
  title text NOT NULL,
  status text NOT NULL DEFAULT 'open',
  notes text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);
GRANT SELECT ON public.diamond_remediation_tasks TO authenticated;
GRANT ALL ON public.diamond_remediation_tasks TO service_role;
ALTER TABLE public.diamond_remediation_tasks ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "diamond tasks staff read" ON public.diamond_remediation_tasks;
CREATE POLICY "diamond tasks staff read" ON public.diamond_remediation_tasks
  FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));

CREATE TABLE IF NOT EXISTS public.diamond_refusals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id uuid REFERENCES public.diamond_runs(id) ON DELETE SET NULL,
  target_id uuid REFERENCES public.diamond_targets(id) ON DELETE SET NULL,
  operator_id uuid,
  agent_id text,
  intent text NOT NULL,
  tier text NOT NULL,
  constrained text NOT NULL,
  refusals text[] NOT NULL DEFAULT '{}',
  reason text NOT NULL,
  request_url text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS diamond_refusals_created_idx ON public.diamond_refusals (created_at DESC);
GRANT SELECT ON public.diamond_refusals TO authenticated;
GRANT ALL ON public.diamond_refusals TO service_role;
ALTER TABLE public.diamond_refusals ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "diamond refusals staff read" ON public.diamond_refusals;
CREATE POLICY "diamond refusals staff read" ON public.diamond_refusals
  FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));

CREATE TABLE IF NOT EXISTS public.diamond_control (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  emergency_stop boolean NOT NULL DEFAULT false,
  updated_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now(),
  note text
);
INSERT INTO public.diamond_control (id, emergency_stop) VALUES (true, false)
  ON CONFLICT (id) DO NOTHING;
GRANT SELECT ON public.diamond_control TO authenticated;
GRANT ALL ON public.diamond_control TO service_role;
ALTER TABLE public.diamond_control ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "diamond control staff read" ON public.diamond_control;
CREATE POLICY "diamond control staff read" ON public.diamond_control
  FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));