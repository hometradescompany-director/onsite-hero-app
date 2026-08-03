ALTER TABLE public.research_sources
  ADD COLUMN IF NOT EXISTS format_kind text,
  ADD COLUMN IF NOT EXISTS format_eligible boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS license_id text,
  ADD COLUMN IF NOT EXISTS license_url text,
  ADD COLUMN IF NOT EXISTS license_detected_from text,
  ADD COLUMN IF NOT EXISTS license_eligible boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS eligibility text NOT NULL DEFAULT 'unassessed',
  ADD COLUMN IF NOT EXISTS eligibility_reason text,
  ADD COLUMN IF NOT EXISTS fingerprint_algo text NOT NULL DEFAULT 'sha256',
  ADD COLUMN IF NOT EXISTS fingerprint_status text NOT NULL DEFAULT 'unverified',
  ADD COLUMN IF NOT EXISTS fingerprint_verified_at timestamptz,
  ADD COLUMN IF NOT EXISTS fingerprint_observed text;

ALTER TABLE public.research_sources
  DROP CONSTRAINT IF EXISTS research_sources_eligibility_check;
ALTER TABLE public.research_sources
  ADD CONSTRAINT research_sources_eligibility_check
  CHECK (eligibility IN ('unassessed','eligible','restricted','ineligible'));

ALTER TABLE public.research_sources
  DROP CONSTRAINT IF EXISTS research_sources_fingerprint_status_check;
ALTER TABLE public.research_sources
  ADD CONSTRAINT research_sources_fingerprint_status_check
  CHECK (fingerprint_status IN ('unverified','verified','mismatch','missing_snapshot'));