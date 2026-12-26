ALTER TABLE public.leads ADD COLUMN source_receipt text;

COMMENT ON COLUMN public.leads.source_receipt IS
  'Opaque one-way receipt of the external source (e.g. mailbox + email thread). Never the source content.';

ALTER TABLE public.leads ADD CONSTRAINT leads_source_receipt_shape
  CHECK (source_receipt IS NULL OR source_receipt ~ '^[a-z][a-z0-9-]*:v[0-9]+:[0-9a-f]{64}$');

CREATE UNIQUE INDEX leads_org_source_receipt_key
  ON public.leads (organisation_id, source_receipt)
  WHERE source_receipt IS NOT NULL;

CREATE OR REPLACE FUNCTION public.guard_lead_source_receipt()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  IF coalesce(auth.role(), '') NOT IN ('authenticated', 'anon') THEN RETURN NEW; END IF;
  IF NEW.source_receipt IS DISTINCT FROM OLD.source_receipt
     OR (OLD.source_receipt IS NOT NULL AND NEW.organisation_id IS DISTINCT FROM OLD.organisation_id) THEN
    RAISE EXCEPTION 'A lead''s source receipt cannot be changed' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER leads_guard_source_receipt
  BEFORE UPDATE ON public.leads
  FOR EACH ROW EXECUTE FUNCTION public.guard_lead_source_receipt();