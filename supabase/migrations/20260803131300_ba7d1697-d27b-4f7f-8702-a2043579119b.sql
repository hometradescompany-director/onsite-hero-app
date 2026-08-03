-- ============ Steward Research: enums ============
DO $$ BEGIN CREATE TYPE public.research_provenance_mode AS ENUM ('direct_fetch','human_entry','model_inference'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.research_epistemic_class AS ENUM ('observed','reported','inferred','modelled','speculative'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.research_run_stage AS ENUM ('mission','boundary','sources','claims','identities','relationships','unknowns','models','promotion','complete'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.research_review_status AS ENUM ('pending','accepted','rejected','returned'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ============ missions ============
CREATE TABLE IF NOT EXISTS public.research_missions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  question text NOT NULL,
  status text NOT NULL DEFAULT 'active',
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.research_missions TO authenticated;
GRANT ALL ON public.research_missions TO service_role;
ALTER TABLE public.research_missions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "research_missions_staff" ON public.research_missions FOR ALL TO authenticated USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));

-- ============ boundaries ============
CREATE TABLE IF NOT EXISTS public.research_boundaries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mission_id uuid NOT NULL REFERENCES public.research_missions(id) ON DELETE CASCADE,
  inside jsonb NOT NULL DEFAULT '[]'::jsonb,
  outside jsonb NOT NULL DEFAULT '[]'::jsonb,
  rationale text NOT NULL DEFAULT '',
  review_status public.research_review_status NOT NULL DEFAULT 'pending',
  reviewer_notes text,
  reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.research_boundaries TO authenticated;
GRANT ALL ON public.research_boundaries TO service_role;
ALTER TABLE public.research_boundaries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "research_boundaries_staff" ON public.research_boundaries FOR ALL TO authenticated USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));

-- ============ runs ============
CREATE TABLE IF NOT EXISTS public.research_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mission_id uuid NOT NULL REFERENCES public.research_missions(id) ON DELETE CASCADE,
  stage public.research_run_stage NOT NULL DEFAULT 'mission',
  paused boolean NOT NULL DEFAULT false,
  checkpoint jsonb NOT NULL DEFAULT '{}'::jsonb,
  started_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.research_runs TO authenticated;
GRANT ALL ON public.research_runs TO service_role;
ALTER TABLE public.research_runs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "research_runs_staff" ON public.research_runs FOR ALL TO authenticated USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));

-- ============ sources ============
CREATE TABLE IF NOT EXISTS public.research_sources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mission_id uuid NOT NULL REFERENCES public.research_missions(id) ON DELETE CASCADE,
  url text NOT NULL,
  title text,
  publisher text,
  provenance_mode public.research_provenance_mode NOT NULL DEFAULT 'direct_fetch',
  http_status integer,
  content_hash text,
  content_type text,
  byte_size integer,
  snapshot_path text,
  inspected boolean NOT NULL DEFAULT false,
  retrieved_at timestamptz,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (mission_id, content_hash)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.research_sources TO authenticated;
GRANT ALL ON public.research_sources TO service_role;
ALTER TABLE public.research_sources ENABLE ROW LEVEL SECURITY;
CREATE POLICY "research_sources_staff" ON public.research_sources FOR ALL TO authenticated USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));

-- ============ claims ============
CREATE TABLE IF NOT EXISTS public.research_claims (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mission_id uuid NOT NULL REFERENCES public.research_missions(id) ON DELETE CASCADE,
  statement text NOT NULL,
  epistemic_class public.research_epistemic_class NOT NULL DEFAULT 'reported',
  dimensions jsonb NOT NULL DEFAULT '{}'::jsonb,
  confidence numeric NOT NULL DEFAULT 0,
  version integer NOT NULL DEFAULT 1,
  superseded_by uuid REFERENCES public.research_claims(id) ON DELETE SET NULL,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.research_claims TO authenticated;
GRANT ALL ON public.research_claims TO service_role;
ALTER TABLE public.research_claims ENABLE ROW LEVEL SECURITY;
CREATE POLICY "research_claims_staff" ON public.research_claims FOR ALL TO authenticated USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));

CREATE TABLE IF NOT EXISTS public.research_claim_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  claim_id uuid NOT NULL REFERENCES public.research_claims(id) ON DELETE CASCADE,
  version integer NOT NULL,
  statement text NOT NULL,
  epistemic_class public.research_epistemic_class NOT NULL,
  dimensions jsonb NOT NULL DEFAULT '{}'::jsonb,
  confidence numeric NOT NULL DEFAULT 0,
  changed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.research_claim_versions TO authenticated;
GRANT ALL ON public.research_claim_versions TO service_role;
ALTER TABLE public.research_claim_versions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "research_claim_versions_staff" ON public.research_claim_versions FOR ALL TO authenticated USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));

-- ============ evidence links ============
CREATE TABLE IF NOT EXISTS public.research_evidence_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mission_id uuid NOT NULL REFERENCES public.research_missions(id) ON DELETE CASCADE,
  source_id uuid NOT NULL REFERENCES public.research_sources(id) ON DELETE CASCADE,
  target_kind text NOT NULL,
  target_id uuid NOT NULL,
  excerpt text,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.research_evidence_links TO authenticated;
GRANT ALL ON public.research_evidence_links TO service_role;
ALTER TABLE public.research_evidence_links ENABLE ROW LEVEL SECURITY;
CREATE POLICY "research_evidence_links_staff" ON public.research_evidence_links FOR ALL TO authenticated USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));

-- ============ unknowns ============
CREATE TABLE IF NOT EXISTS public.research_unknowns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mission_id uuid NOT NULL REFERENCES public.research_missions(id) ON DELETE CASCADE,
  question text NOT NULL,
  reason text,
  blocking boolean NOT NULL DEFAULT false,
  resolved boolean NOT NULL DEFAULT false,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.research_unknowns TO authenticated;
GRANT ALL ON public.research_unknowns TO service_role;
ALTER TABLE public.research_unknowns ENABLE ROW LEVEL SECURITY;
CREATE POLICY "research_unknowns_staff" ON public.research_unknowns FOR ALL TO authenticated USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));

-- ============ model runs ============
CREATE TABLE IF NOT EXISTS public.research_model_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mission_id uuid NOT NULL REFERENCES public.research_missions(id) ON DELETE CASCADE,
  scenario text NOT NULL,
  assumptions jsonb NOT NULL DEFAULT '[]'::jsonb,
  trajectory jsonb NOT NULL DEFAULT '[]'::jsonb,
  counter_model jsonb NOT NULL DEFAULT '{}'::jsonb,
  conditional boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.research_model_runs TO authenticated;
GRANT ALL ON public.research_model_runs TO service_role;
ALTER TABLE public.research_model_runs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "research_model_runs_staff" ON public.research_model_runs FOR ALL TO authenticated USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));

-- ============ promotion candidates ============
CREATE TABLE IF NOT EXISTS public.research_promotion_candidates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mission_id uuid NOT NULL REFERENCES public.research_missions(id) ON DELETE CASCADE,
  candidate_type text NOT NULL,
  title text NOT NULL,
  proposal jsonb NOT NULL DEFAULT '{}'::jsonb,
  review_status public.research_review_status NOT NULL DEFAULT 'pending',
  reviewer_notes text,
  reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.research_promotion_candidates TO authenticated;
GRANT ALL ON public.research_promotion_candidates TO service_role;
ALTER TABLE public.research_promotion_candidates ENABLE ROW LEVEL SECURITY;
CREATE POLICY "research_promotion_candidates_staff" ON public.research_promotion_candidates FOR ALL TO authenticated USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));

-- ============ capabilities (authority envelope) ============
CREATE TABLE IF NOT EXISTS public.research_capabilities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text NOT NULL UNIQUE,
  label text NOT NULL,
  state text NOT NULL DEFAULT 'not_implemented',
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.research_capabilities TO authenticated;
GRANT ALL ON public.research_capabilities TO service_role;
ALTER TABLE public.research_capabilities ENABLE ROW LEVEL SECURITY;
CREATE POLICY "research_capabilities_staff_read" ON public.research_capabilities FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));

INSERT INTO public.research_capabilities (key, label, state, notes) VALUES
  ('research.fetch_url','Retrieve a human-supplied public URL','allowed','SSRF-guarded direct fetch with hash + snapshot.'),
  ('research.autonomous_search','Autonomous web search','not_implemented','No retrieval provider is connected.'),
  ('research.observatory_map','Geographic observatory map','not_implemented','No map library or tile provider installed.'),
  ('research.promote_doctrine','Promote findings into constitutional doctrine','prohibited','Doctrine changes require human authorship.'),
  ('research.write_atlas','Write directly into the Atlas substrate','prohibited','Atlas hubs are declarative and human-authored.')
ON CONFLICT (key) DO NOTHING;

-- ============ updated_at triggers ============
CREATE OR REPLACE FUNCTION public.research_touch_updated_at() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END $$;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['research_missions','research_boundaries','research_runs','research_sources','research_claims','research_unknowns','research_promotion_candidates','research_capabilities'] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS %I ON public.%I', 'trg_touch_' || t, t);
    EXECUTE format('CREATE TRIGGER %I BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.research_touch_updated_at()', 'trg_touch_' || t, t);
  END LOOP;
END $$;

CREATE INDEX IF NOT EXISTS idx_research_sources_mission ON public.research_sources(mission_id);
CREATE INDEX IF NOT EXISTS idx_research_claims_mission ON public.research_claims(mission_id);
CREATE INDEX IF NOT EXISTS idx_research_evidence_target ON public.research_evidence_links(target_kind, target_id);