-- Atlas governed knowledge layer + first bounded research domain (feng shui).
-- Additive only. Rollback is by disabling (enabled = false), never dropping.

CREATE TYPE public.knowledge_review_state AS ENUM ('draft','under_review','labelled','approved','rejected','retired');
CREATE TYPE public.knowledge_evidence_type AS ENUM ('traditional_claim','modern_design_interpretation','empirical_finding','calculation','hypothesis','unknown');

CREATE TABLE public.knowledge_domains (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT,
  contract_version TEXT NOT NULL DEFAULT 'atlas-knowledge/v1',
  knowledge_version INTEGER NOT NULL DEFAULT 1,
  enabled BOOLEAN NOT NULL DEFAULT true,
  disabled_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.knowledge_domains TO authenticated;
GRANT ALL ON public.knowledge_domains TO service_role;
ALTER TABLE public.knowledge_domains ENABLE ROW LEVEL SECURITY;
CREATE POLICY "knowledge_domains readable by staff" ON public.knowledge_domains
  FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));
CREATE POLICY "knowledge_domains managed by admins" ON public.knowledge_domains
  FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

CREATE TABLE public.fengshui_traditions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  school TEXT NOT NULL,
  region TEXT,
  period TEXT,
  description TEXT,
  enabled BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.fengshui_traditions TO authenticated;
GRANT ALL ON public.fengshui_traditions TO service_role;
ALTER TABLE public.fengshui_traditions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "fengshui_traditions readable by staff" ON public.fengshui_traditions
  FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));
CREATE POLICY "fengshui_traditions managed by admins" ON public.fengshui_traditions
  FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

CREATE TABLE public.fengshui_claims (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  domain_id UUID NOT NULL REFERENCES public.knowledge_domains(id) ON DELETE RESTRICT,
  tradition_id UUID REFERENCES public.fengshui_traditions(id) ON DELETE RESTRICT,
  mission_id UUID REFERENCES public.research_missions(id) ON DELETE SET NULL,
  research_claim_id UUID REFERENCES public.research_claims(id) ON DELETE SET NULL,
  claim_original TEXT,
  claim_original_language TEXT,
  claim_normalised TEXT NOT NULL,
  translation_note TEXT,
  spatial_entity TEXT NOT NULL,
  orientation TEXT,
  orientation_dependent BOOLEAN NOT NULL DEFAULT false,
  environment_context TEXT,
  intended_outcome TEXT,
  evidence_type public.knowledge_evidence_type NOT NULL DEFAULT 'traditional_claim',
  source_quality NUMERIC(3,2) NOT NULL DEFAULT 0 CHECK (source_quality BETWEEN 0 AND 1),
  corroboration NUMERIC(3,2) NOT NULL DEFAULT 0 CHECK (corroboration BETWEEN 0 AND 1),
  recency NUMERIC(3,2) NOT NULL DEFAULT 0 CHECK (recency BETWEEN 0 AND 1),
  directness NUMERIC(3,2) NOT NULL DEFAULT 0 CHECK (directness BETWEEN 0 AND 1),
  confidence NUMERIC(3,2) NOT NULL DEFAULT 0 CHECK (confidence BETWEEN 0 AND 1),
  uncertainty_note TEXT,
  cultural_context TEXT,
  testability TEXT NOT NULL DEFAULT 'untested',
  review_state public.knowledge_review_state NOT NULL DEFAULT 'draft',
  reviewer_notes TEXT,
  reviewed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  version INTEGER NOT NULL DEFAULT 1,
  supersedes_id UUID REFERENCES public.fengshui_claims(id) ON DELETE SET NULL,
  enabled BOOLEAN NOT NULL DEFAULT true,
  disabled_at TIMESTAMPTZ,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX fengshui_claims_lookup_idx ON public.fengshui_claims (domain_id, spatial_entity, review_state, enabled);
GRANT SELECT ON public.fengshui_claims TO authenticated;
GRANT ALL ON public.fengshui_claims TO service_role;
ALTER TABLE public.fengshui_claims ENABLE ROW LEVEL SECURITY;
CREATE POLICY "fengshui_claims readable by staff" ON public.fengshui_claims
  FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));
CREATE POLICY "fengshui_claims managed by admins" ON public.fengshui_claims
  FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

CREATE TABLE public.fengshui_claim_sources (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  claim_id UUID NOT NULL REFERENCES public.fengshui_claims(id) ON DELETE CASCADE,
  source_id UUID REFERENCES public.research_sources(id) ON DELETE SET NULL,
  citation TEXT,
  quoted_passage TEXT,
  translation_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.fengshui_claim_sources TO authenticated;
GRANT ALL ON public.fengshui_claim_sources TO service_role;
ALTER TABLE public.fengshui_claim_sources ENABLE ROW LEVEL SECURITY;
CREATE POLICY "fengshui_claim_sources readable by staff" ON public.fengshui_claim_sources
  FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));
CREATE POLICY "fengshui_claim_sources managed by admins" ON public.fengshui_claim_sources
  FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

CREATE TABLE public.fengshui_claim_contradictions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  claim_id UUID NOT NULL REFERENCES public.fengshui_claims(id) ON DELETE CASCADE,
  contradicts_claim_id UUID NOT NULL REFERENCES public.fengshui_claims(id) ON DELETE CASCADE,
  nature TEXT NOT NULL,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (claim_id, contradicts_claim_id)
);
GRANT SELECT ON public.fengshui_claim_contradictions TO authenticated;
GRANT ALL ON public.fengshui_claim_contradictions TO service_role;
ALTER TABLE public.fengshui_claim_contradictions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "fengshui_contradictions readable by staff" ON public.fengshui_claim_contradictions
  FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));
CREATE POLICY "fengshui_contradictions managed by admins" ON public.fengshui_claim_contradictions
  FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

-- Outcome feedback. Pseudonymous by construction: no address, photo, person or property id.
CREATE TABLE public.fengshui_claim_observations (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  claim_id UUID NOT NULL REFERENCES public.fengshui_claims(id) ON DELETE CASCADE,
  subject_ref TEXT NOT NULL,
  client_slug TEXT,
  outcome TEXT NOT NULL,
  summary TEXT,
  confidence NUMERIC(3,2) NOT NULL DEFAULT 0.5 CHECK (confidence BETWEEN 0 AND 1),
  promoted BOOLEAN NOT NULL DEFAULT false,
  observed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT fengshui_subject_ref_is_opaque CHECK (subject_ref ~ '^[a-z0-9_:-]{8,128}$')
);
CREATE INDEX fengshui_claim_observations_claim_idx ON public.fengshui_claim_observations (claim_id, observed_at DESC);
GRANT ALL ON public.fengshui_claim_observations TO service_role;
GRANT SELECT ON public.fengshui_claim_observations TO authenticated;
ALTER TABLE public.fengshui_claim_observations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "fengshui_observations readable by admins" ON public.fengshui_claim_observations
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin'));

CREATE TRIGGER knowledge_domains_touch BEFORE UPDATE ON public.knowledge_domains
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER fengshui_traditions_touch BEFORE UPDATE ON public.fengshui_traditions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER fengshui_claims_touch BEFORE UPDATE ON public.fengshui_claims
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- The domain row itself is structure, not claim content. No claims are seeded.
INSERT INTO public.knowledge_domains (slug, name, description, enabled)
VALUES ('feng_shui', 'Feng Shui', 'First bounded Atlas research domain. Traditional, modern-design, empirical and hypothetical material kept distinguishable; schools are never flattened.', true);