-- Document intake custody. Fail closed on interrupted or ambiguous business writes.
-- This migration does not retry, repair, or mutate historical intake records.
CREATE TABLE public.document_intake_attempts (
  document_id uuid PRIMARY KEY REFERENCES public.document_uploads(id) ON DELETE RESTRICT,
  attempt_id uuid NOT NULL UNIQUE,
  actor_user_id uuid NOT NULL,
  organisation_id uuid NOT NULL,
  started_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  original_review_notes text,
  completed_at timestamptz,
  CONSTRAINT document_intake_attempt_time CHECK (completed_at IS NULL OR completed_at >= started_at)
);

ALTER TABLE public.document_intake_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.document_intake_attempts FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.document_intake_attempts TO service_role;
-- RLS does not guard TRUNCATE; protected rows must not be erased via that path.
REVOKE TRUNCATE ON public.document_uploads FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.guard_document_intake_attempt()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog
AS $guard$
DECLARE
  _prefix constant text := 'ATLAS_COMMIT_RECOVERY_V1:';
  _marker boolean;
  _attempt public.document_intake_attempts%ROWTYPE;
  _attempt_id uuid;
  _actor uuid;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.status = 'committed' OR left(coalesce(NEW.review_notes, ''), length(_prefix)) = _prefix THEN
      RAISE EXCEPTION 'Intake custody starts from a reviewed document' USING ERRCODE = '55000';
    END IF;
    RETURN NEW;
  END IF;

  SELECT * INTO _attempt FROM public.document_intake_attempts WHERE document_id = OLD.id;
  IF TG_OP = 'DELETE' THEN
    IF FOUND OR OLD.status = 'committed' OR left(coalesce(OLD.review_notes, ''), length(_prefix)) = _prefix THEN
      RAISE EXCEPTION 'Intake custody prohibits deletion' USING ERRCODE = '55000';
    END IF;
    RETURN OLD;
  END IF;

  IF FOUND THEN
    IF _attempt.completed_at IS NOT NULL THEN
      IF NEW.status IS DISTINCT FROM OLD.status OR NEW.id IS DISTINCT FROM OLD.id
         OR NEW.organisation_id IS DISTINCT FROM OLD.organisation_id
         OR left(coalesce(NEW.review_notes, ''), length(_prefix)) = _prefix THEN
        RAISE EXCEPTION 'Completed intake cannot be reopened or re-claimed' USING ERRCODE = '55000';
      END IF;
      RETURN NEW;
    END IF;
    -- Only the server completion RPC has authority to finish a claimed row.
    -- All values besides the associations, status, notes and updated_at are frozen.
    IF auth.role() IS DISTINCT FROM 'service_role'
       OR current_setting('atlas.intake_completing', true) IS DISTINCT FROM _attempt.attempt_id::text
       OR OLD.status <> 'failed' OR NEW.status <> 'committed'
       OR NEW.review_notes IS DISTINCT FROM _attempt.original_review_notes
       OR (to_jsonb(NEW) - ARRAY['status','review_notes','customer_id','job_id','quote_id','invoice_id','supplier_id','property_id','updated_at'])
          IS DISTINCT FROM
          (to_jsonb(OLD) - ARRAY['status','review_notes','customer_id','job_id','quote_id','invoice_id','supplier_id','property_id','updated_at']) THEN
      RAISE EXCEPTION 'Intake attempt is held for reconciliation; direct update refused' USING ERRCODE = '55000';
    END IF;
    UPDATE public.document_intake_attempts SET completed_at = clock_timestamp()
      WHERE document_id = OLD.id AND attempt_id = _attempt.attempt_id AND completed_at IS NULL;
    IF NOT FOUND THEN RAISE EXCEPTION 'Intake attempt completion not confirmed' USING ERRCODE = '55000'; END IF;
    RETURN NEW;
  END IF;

  -- Legacy committed rows are not eligible for replay; pre-existing marker rows
  -- cannot be silently cleared, even if no corresponding ledger is present.
  IF OLD.status = 'committed' THEN
    IF NEW.status IS DISTINCT FROM OLD.status OR NEW.id IS DISTINCT FROM OLD.id
       OR NEW.organisation_id IS DISTINCT FROM OLD.organisation_id
       OR left(coalesce(NEW.review_notes, ''), length(_prefix)) = _prefix THEN
      RAISE EXCEPTION 'Committed intake cannot be reopened' USING ERRCODE = '55000';
    END IF;
    RETURN NEW;
  END IF;
  IF left(coalesce(OLD.review_notes, ''), length(_prefix)) = _prefix THEN
    RAISE EXCEPTION 'Unjournaled intake marker requires steward reconciliation' USING ERRCODE = '55000';
  END IF;

  _marker := left(coalesce(NEW.review_notes, ''), length(_prefix)) = _prefix;
  IF NEW.status = 'committed' THEN
    RAISE EXCEPTION 'Commit requires an authorised durable attempt' USING ERRCODE = '55000';
  END IF;
  IF NOT _marker THEN RETURN NEW; END IF;

  _actor := auth.uid();
  IF auth.role() IS DISTINCT FROM 'authenticated' OR _actor IS NULL
     OR OLD.organisation_id IS NULL OR OLD.status <> 'review' OR NEW.status <> 'failed'
     OR public.is_staff(_actor) IS DISTINCT FROM true
     OR public.in_active_org(OLD.organisation_id) IS DISTINCT FROM true
     OR (to_jsonb(NEW) - ARRAY['status','review_notes','updated_at'])
        IS DISTINCT FROM (to_jsonb(OLD) - ARRAY['status','review_notes','updated_at']) THEN
    RAISE EXCEPTION 'Invalid intake claim' USING ERRCODE = '55000';
  END IF;
  IF substring(NEW.review_notes from length(_prefix) + 1 for 36)
       !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    RAISE EXCEPTION 'Invalid intake attempt identity' USING ERRCODE = '55000';
  END IF;
  _attempt_id := substring(NEW.review_notes from length(_prefix) + 1 for 36)::uuid;
  IF NEW.review_notes IS DISTINCT FROM _prefix || _attempt_id::text || chr(10) || coalesce(OLD.review_notes, '') THEN
    RAISE EXCEPTION 'Invalid intake claim note' USING ERRCODE = '55000';
  END IF;
  INSERT INTO public.document_intake_attempts(document_id, attempt_id, actor_user_id, organisation_id, original_review_notes)
    VALUES(OLD.id, _attempt_id, _actor, OLD.organisation_id, OLD.review_notes);
  RETURN NEW;
END
$guard$;
REVOKE ALL ON FUNCTION public.guard_document_intake_attempt() FROM PUBLIC, anon, authenticated, service_role;
CREATE TRIGGER document_intake_attempt_guard
BEFORE INSERT OR UPDATE OR DELETE ON public.document_uploads
FOR EACH ROW EXECUTE FUNCTION public.guard_document_intake_attempt();

-- Finishing is atomic with the ledger completion, and bound to the exact
-- document, attempt, original actor and organisation. No generic reset RPC.
CREATE FUNCTION public.complete_document_intake_attempt(
  _document_id uuid, _attempt_id uuid, _actor_user_id uuid, _organisation_id uuid,
  _customer_id uuid, _job_id uuid, _quote_id uuid, _invoice_id uuid,
  _supplier_id uuid, _property_id uuid
) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog
AS $finish$
DECLARE
  _doc public.document_uploads%ROWTYPE;
  _attempt public.document_intake_attempts%ROWTYPE;
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION 'Server completion only' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO _doc FROM public.document_uploads WHERE id = _document_id FOR UPDATE;
  IF NOT FOUND THEN RETURN false; END IF;
  SELECT * INTO _attempt FROM public.document_intake_attempts WHERE document_id = _document_id;
  IF NOT FOUND OR _attempt.attempt_id IS DISTINCT FROM _attempt_id
     OR _attempt.actor_user_id IS DISTINCT FROM _actor_user_id
     OR _attempt.organisation_id IS DISTINCT FROM _organisation_id
     OR _doc.organisation_id IS DISTINCT FROM _organisation_id
     OR _attempt.completed_at IS NOT NULL OR _doc.status <> 'failed' THEN
    RETURN false;
  END IF;
  PERFORM set_config('atlas.intake_completing', _attempt_id::text, true);
  UPDATE public.document_uploads SET
    status = 'committed', review_notes = _attempt.original_review_notes,
    customer_id = _customer_id, job_id = _job_id, quote_id = _quote_id,
    invoice_id = _invoice_id, supplier_id = _supplier_id, property_id = _property_id
  WHERE id = _document_id;
  IF NOT FOUND THEN RETURN false; END IF;
  PERFORM set_config('atlas.intake_completing', '', true);
  RETURN true;
END
$finish$;
REVOKE ALL ON FUNCTION public.complete_document_intake_attempt(uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.complete_document_intake_attempt(uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid)
  TO service_role;
