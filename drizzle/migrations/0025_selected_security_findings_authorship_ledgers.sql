-- Selected security findings, 26 December 2026 (third set).

-- 1. Authorship: the author column is the signed-in writer on insert and never changes.
CREATE OR REPLACE FUNCTION public.pin_row_author()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  _col text := TG_ARGV[0];
  _val uuid;
BEGIN
  IF coalesce(auth.role(), '') NOT IN ('authenticated', 'anon') THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN
    _val := auth.uid();
  ELSE
    EXECUTE format('SELECT ($1).%I', _col) INTO _val USING OLD;
  END IF;
  NEW := jsonb_populate_record(NEW, jsonb_build_object(_col, _val));
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS entity_relationships_pin_author ON public.entity_relationships;
CREATE TRIGGER entity_relationships_pin_author BEFORE INSERT OR UPDATE ON public.entity_relationships
  FOR EACH ROW EXECUTE FUNCTION public.pin_row_author('created_by');
DROP TRIGGER IF EXISTS entity_attributes_pin_author ON public.entity_attributes;
CREATE TRIGGER entity_attributes_pin_author BEFORE INSERT OR UPDATE ON public.entity_attributes
  FOR EACH ROW EXECUTE FUNCTION public.pin_row_author('created_by');
DROP TRIGGER IF EXISTS research_missions_pin_author ON public.research_missions;
CREATE TRIGGER research_missions_pin_author BEFORE INSERT OR UPDATE ON public.research_missions
  FOR EACH ROW EXECUTE FUNCTION public.pin_row_author('created_by');
DROP TRIGGER IF EXISTS research_runs_pin_author ON public.research_runs;
CREATE TRIGGER research_runs_pin_author BEFORE INSERT OR UPDATE ON public.research_runs
  FOR EACH ROW EXECUTE FUNCTION public.pin_row_author('started_by');
DROP TRIGGER IF EXISTS research_sources_pin_author ON public.research_sources;
CREATE TRIGGER research_sources_pin_author BEFORE INSERT OR UPDATE ON public.research_sources
  FOR EACH ROW EXECUTE FUNCTION public.pin_row_author('created_by');
DROP TRIGGER IF EXISTS research_model_runs_pin_author ON public.research_model_runs;
CREATE TRIGGER research_model_runs_pin_author BEFORE INSERT OR UPDATE ON public.research_model_runs
  FOR EACH ROW EXECUTE FUNCTION public.pin_row_author('created_by');
DROP TRIGGER IF EXISTS research_evidence_links_pin_author ON public.research_evidence_links;
CREATE TRIGGER research_evidence_links_pin_author BEFORE INSERT OR UPDATE ON public.research_evidence_links
  FOR EACH ROW EXECUTE FUNCTION public.pin_row_author('created_by');

-- 2. Document uploads: the upload date is the database's.
DROP TRIGGER IF EXISTS document_uploads_pin_created_at ON public.document_uploads;
CREATE TRIGGER document_uploads_pin_created_at BEFORE INSERT OR UPDATE ON public.document_uploads
  FOR EACH ROW EXECUTE FUNCTION public.pin_created_at();

-- 3. Cost history is append-only for signed-in writers: a new row is dated now and
--    attributed to the writer; an existing row may only be closed, once, at closing time.
CREATE OR REPLACE FUNCTION public.guard_cost_history_ledger()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  _closing boolean;
BEGIN
  IF coalesce(auth.role(), '') NOT IN ('authenticated', 'anon') THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.changed_by := auth.uid();
    NEW.created_at := now();
    NEW.effective_from := now();
    NEW.effective_to := NULL;
    RETURN NEW;
  END IF;
  _closing := OLD.effective_to IS NULL AND NEW.effective_to IS NOT NULL;
  NEW := OLD;
  IF _closing THEN NEW.effective_to := now(); END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS cost_history_guard_ledger ON public.cost_history;
CREATE TRIGGER cost_history_guard_ledger BEFORE INSERT OR UPDATE ON public.cost_history
  FOR EACH ROW EXECUTE FUNCTION public.guard_cost_history_ledger();

-- 4. Message links: the linked record must belong to the writer's active organisation.
CREATE OR REPLACE FUNCTION public.guard_communication_link_target()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  _ok boolean;
BEGIN
  IF coalesce(auth.role(), '') NOT IN ('authenticated', 'anon') THEN RETURN NEW; END IF;
  IF lower(NEW.target_kind) = 'photo' THEN
    SELECT EXISTS (
      SELECT 1 FROM public.job_photos p
      WHERE p.id = NEW.target_id AND public.job_in_active_org(p.job_id)
    ) INTO _ok;
  ELSE
    _ok := public.entity_in_active_org(NEW.target_kind, NEW.target_id);
  END IF;
  IF NOT coalesce(_ok, false) THEN
    RAISE EXCEPTION 'link refused: target is not a record of the active organisation'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS communication_links_guard_target ON public.communication_links;
CREATE TRIGGER communication_links_guard_target BEFORE INSERT OR UPDATE ON public.communication_links
  FOR EACH ROW EXECUTE FUNCTION public.guard_communication_link_target();

-- 5. Steward thresholds: admins read, only the owner changes the readiness bar.
DROP POLICY IF EXISTS "Thresholds managed by admin or owner" ON public.steward_thresholds;
CREATE POLICY "Thresholds readable by admin or owner" ON public.steward_thresholds
  FOR SELECT TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin'::public.app_role))
      OR (select public.has_role((select auth.uid()), 'owner'::public.app_role)));
CREATE POLICY "Thresholds inserted by owner" ON public.steward_thresholds
  FOR INSERT TO authenticated
  WITH CHECK ((select public.has_role((select auth.uid()), 'owner'::public.app_role)));
CREATE POLICY "Thresholds updated by owner" ON public.steward_thresholds
  FOR UPDATE TO authenticated
  USING ((select public.has_role((select auth.uid()), 'owner'::public.app_role)))
  WITH CHECK ((select public.has_role((select auth.uid()), 'owner'::public.app_role)));
CREATE POLICY "Thresholds deleted by owner" ON public.steward_thresholds
  FOR DELETE TO authenticated
  USING ((select public.has_role((select auth.uid()), 'owner'::public.app_role)));

-- 6. Steward evidence: nobody records or alters scoring evidence about themselves.
CREATE OR REPLACE FUNCTION public.guard_steward_observation_non_self()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF coalesce(auth.role(), '') NOT IN ('authenticated', 'anon') THEN
    IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
    RETURN NEW;
  END IF;
  IF (TG_OP <> 'DELETE' AND NEW.user_id = auth.uid())
     OR (TG_OP <> 'INSERT' AND OLD.user_id = auth.uid()) THEN
    RAISE EXCEPTION 'Forbidden: steward evidence about yourself must be recorded by someone else'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS steward_observations_guard_non_self ON public.steward_observations;
CREATE TRIGGER steward_observations_guard_non_self BEFORE INSERT OR UPDATE OR DELETE ON public.steward_observations
  FOR EACH ROW EXECUTE FUNCTION public.guard_steward_observation_non_self();