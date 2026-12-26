-- 1. Cloud health checks: read-only for admins/owners; writes only from the server health check.
DROP POLICY IF EXISTS cloud_health_checks_admin_all ON public.cloud_health_checks;
CREATE POLICY cloud_health_checks_admin_read ON public.cloud_health_checks
  FOR SELECT TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin'::public.app_role))
      OR (select public.has_role((select auth.uid()), 'owner'::public.app_role)));
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.cloud_health_checks FROM authenticated, anon;
GRANT ALL ON public.cloud_health_checks TO service_role;

-- 2. Cloud integrations: test results are recorded only by the server health check.
CREATE OR REPLACE FUNCTION public.guard_cloud_integration_test_result()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF coalesce(auth.role(), '') NOT IN ('authenticated', 'anon') THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.last_test_at := NULL;
    NEW.last_success_at := NULL;
    IF NEW.status IN ('healthy', 'failing') THEN NEW.status := 'not_configured'; END IF;
  ELSE
    NEW.last_test_at := OLD.last_test_at;
    NEW.last_success_at := OLD.last_success_at;
    IF NEW.status IS DISTINCT FROM OLD.status AND NEW.status IN ('healthy', 'failing') THEN
      RAISE EXCEPTION 'connection test results are recorded only by the health check';
    END IF;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS cloud_integrations_guard_test_result ON public.cloud_integrations;
CREATE TRIGGER cloud_integrations_guard_test_result
  BEFORE INSERT OR UPDATE ON public.cloud_integrations
  FOR EACH ROW EXECUTE FUNCTION public.guard_cloud_integration_test_result();
GRANT ALL ON public.cloud_integrations TO service_role;

-- 3. Permission history: written only by the server after it computes the decision.
DROP POLICY IF EXISTS "permission_checks insert by staff" ON public.permission_checks;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.permission_checks FROM authenticated, anon;
GRANT ALL ON public.permission_checks TO service_role;

-- 4. Approval requests: ordinary requests are decided once and their request fields are immutable.
CREATE OR REPLACE FUNCTION public.guard_github_pr_approval()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE consuming boolean := coalesce(current_setting('atlas.consume_pr_approval', true), '') = 'on';
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.permission_key = 'github.pull_request.open' THEN
      IF NEW.plan_digest IS NULL OR NEW.plan_digest !~ '^[0-9a-f]{64}$' THEN RAISE EXCEPTION 'plan fingerprint required'; END IF;
      IF NEW.expires_at IS NULL OR NEW.expires_at <= now() OR NEW.expires_at > now() + interval '7 days' THEN RAISE EXCEPTION 'expiry must be within 7 days'; END IF;
      IF NEW.status <> 'pending' OR NEW.approver_id IS NOT NULL OR NEW.decided_at IS NOT NULL OR NEW.consumed_at IS NOT NULL OR NEW.consumed_by IS NOT NULL THEN RAISE EXCEPTION 'new approvals start pending'; END IF;
    ELSIF NEW.plan_digest IS NOT NULL OR NEW.consumed_at IS NOT NULL OR NEW.consumed_by IS NOT NULL THEN
      RAISE EXCEPTION 'fingerprint fields are reserved for pull-request approvals';
    END IF;
    RETURN NEW;
  END IF;

  IF OLD.permission_key <> 'github.pull_request.open' AND NEW.permission_key <> 'github.pull_request.open' THEN
    IF NEW.plan_digest IS DISTINCT FROM OLD.plan_digest OR NEW.consumed_at IS DISTINCT FROM OLD.consumed_at OR NEW.consumed_by IS DISTINCT FROM OLD.consumed_by THEN
      RAISE EXCEPTION 'fingerprint fields are reserved for pull-request approvals';
    END IF;
    IF NEW.permission_key IS DISTINCT FROM OLD.permission_key OR NEW.requested_by IS DISTINCT FROM OLD.requested_by
       OR NEW.requested_at IS DISTINCT FROM OLD.requested_at OR NEW.request_reason IS DISTINCT FROM OLD.request_reason
       OR NEW.payload IS DISTINCT FROM OLD.payload
       OR NEW.entity_type IS DISTINCT FROM OLD.entity_type OR NEW.entity_id IS DISTINCT FROM OLD.entity_id THEN
      RAISE EXCEPTION 'request fields are immutable';
    END IF;
    IF OLD.status <> 'pending' THEN RAISE EXCEPTION 'approval already decided'; END IF;
    RETURN NEW;
  END IF;

  IF NEW.permission_key IS DISTINCT FROM OLD.permission_key OR NEW.plan_digest IS DISTINCT FROM OLD.plan_digest
     OR NEW.requested_by IS DISTINCT FROM OLD.requested_by OR NEW.expires_at IS DISTINCT FROM OLD.expires_at
     OR NEW.payload IS DISTINCT FROM OLD.payload OR NEW.requested_at IS DISTINCT FROM OLD.requested_at
     OR NEW.entity_type IS DISTINCT FROM OLD.entity_type OR NEW.entity_id IS DISTINCT FROM OLD.entity_id THEN
    RAISE EXCEPTION 'reviewed approval fields are immutable';
  END IF;
  IF OLD.consumed_at IS NOT NULL THEN RAISE EXCEPTION 'approval already used'; END IF;

  IF consuming THEN
    IF NEW.status IS DISTINCT FROM OLD.status OR NEW.approver_id IS DISTINCT FROM OLD.approver_id
       OR NEW.decided_at IS DISTINCT FROM OLD.decided_at OR NEW.decision_reason IS DISTINCT FROM OLD.decision_reason THEN
      RAISE EXCEPTION 'consumption cannot change the decision';
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.consumed_at IS NOT NULL OR NEW.consumed_by IS NOT NULL THEN RAISE EXCEPTION 'approvals are consumed only by the executor'; END IF;
  IF OLD.status <> 'pending' THEN RAISE EXCEPTION 'approval already decided'; END IF;
  IF NEW.status NOT IN ('approved', 'rejected') THEN RAISE EXCEPTION 'invalid decision'; END IF;
  IF OLD.expires_at <= now() THEN RAISE EXCEPTION 'approval expired'; END IF;
  IF auth.uid() IS NULL OR NEW.approver_id IS DISTINCT FROM auth.uid() THEN RAISE EXCEPTION 'approver must be the deciding user'; END IF;
  IF NEW.approver_id = OLD.requested_by THEN RAISE EXCEPTION 'requesters cannot approve their own request'; END IF;
  IF NOT (public.has_role(auth.uid(), 'owner') OR public.has_role(auth.uid(), 'admin')) THEN RAISE EXCEPTION 'owner or admin required'; END IF;
  IF public.has_role(auth.uid(), 'ai_agent') THEN RAISE EXCEPTION 'agents cannot decide approvals'; END IF;
  IF coalesce(btrim(NEW.decision_reason), '') = '' THEN RAISE EXCEPTION 'a reason is required'; END IF;
  NEW.decided_at := now();
  RETURN NEW;
END $function$;

-- 5. "Added on" dates are set by the database for signed-in writers and never change.
CREATE OR REPLACE FUNCTION public.pin_created_at()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF coalesce(auth.role(), '') IN ('authenticated', 'anon') THEN
    IF TG_OP = 'INSERT' THEN NEW.created_at := now(); ELSE NEW.created_at := OLD.created_at; END IF;
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS entity_attachments_pin_created_at ON public.entity_attachments;
CREATE TRIGGER entity_attachments_pin_created_at BEFORE INSERT OR UPDATE ON public.entity_attachments
  FOR EACH ROW EXECUTE FUNCTION public.pin_created_at();
DROP TRIGGER IF EXISTS entity_notes_pin_created_at ON public.entity_notes;
CREATE TRIGGER entity_notes_pin_created_at BEFORE INSERT OR UPDATE ON public.entity_notes
  FOR EACH ROW EXECUTE FUNCTION public.pin_created_at();
DROP TRIGGER IF EXISTS entity_relationships_pin_created_at ON public.entity_relationships;
CREATE TRIGGER entity_relationships_pin_created_at BEFORE INSERT OR UPDATE ON public.entity_relationships
  FOR EACH ROW EXECUTE FUNCTION public.pin_created_at();
DROP TRIGGER IF EXISTS codex_documents_pin_created_at ON public.codex_documents;
CREATE TRIGGER codex_documents_pin_created_at BEFORE INSERT OR UPDATE ON public.codex_documents
  FOR EACH ROW EXECUTE FUNCTION public.pin_created_at();

-- Attribute history: the window opens at insert time and closes once, at the time of closing.
CREATE OR REPLACE FUNCTION public.guard_entity_attribute_window()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF coalesce(auth.role(), '') NOT IN ('authenticated', 'anon') THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.created_at := now();
    NEW.effective_from := now();
    NEW.effective_to := NULL;
  ELSE
    NEW.created_at := OLD.created_at;
    NEW.effective_from := OLD.effective_from;
    IF OLD.effective_to IS NOT NULL THEN
      NEW.effective_to := OLD.effective_to;
    ELSIF NEW.effective_to IS NOT NULL THEN
      NEW.effective_to := now();
    END IF;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS entity_attributes_guard_window ON public.entity_attributes;
CREATE TRIGGER entity_attributes_guard_window BEFORE INSERT OR UPDATE ON public.entity_attributes
  FOR EACH ROW EXECUTE FUNCTION public.guard_entity_attribute_window();

-- 6. Steward scoring rules: admins and owners read; only the owner changes them.
DROP POLICY IF EXISTS "Observation kinds managed by admin or owner" ON public.steward_observation_kinds;
DROP POLICY IF EXISTS "researchers read steward_observation_kinds" ON public.steward_observation_kinds;
CREATE POLICY "Observation kinds readable by admin owner or researcher" ON public.steward_observation_kinds
  FOR SELECT TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin'::public.app_role))
      OR (select public.has_role((select auth.uid()), 'owner'::public.app_role))
      OR (select public.is_researcher((select auth.uid()))));
CREATE POLICY "Observation kinds inserted by owner" ON public.steward_observation_kinds
  FOR INSERT TO authenticated
  WITH CHECK ((select public.has_role((select auth.uid()), 'owner'::public.app_role)));
CREATE POLICY "Observation kinds updated by owner" ON public.steward_observation_kinds
  FOR UPDATE TO authenticated
  USING ((select public.has_role((select auth.uid()), 'owner'::public.app_role)))
  WITH CHECK ((select public.has_role((select auth.uid()), 'owner'::public.app_role)));
CREATE POLICY "Observation kinds deleted by owner" ON public.steward_observation_kinds
  FOR DELETE TO authenticated
  USING ((select public.has_role((select auth.uid()), 'owner'::public.app_role)));

-- 7. Customers see property condition and asset records only while their link is current.
DROP POLICY IF EXISTS property_components_customer_read ON public.property_components;
CREATE POLICY property_components_customer_read ON public.property_components
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.customer_properties cp
    JOIN public.customers c ON c.id = cp.customer_id
    WHERE cp.property_id = property_components.property_id
      AND cp.valid_to IS NULL
      AND c.user_id = (select auth.uid())));
DROP POLICY IF EXISTS property_assets_customer_read ON public.property_assets;
CREATE POLICY property_assets_customer_read ON public.property_assets
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.customer_properties cp
    JOIN public.customers c ON c.id = cp.customer_id
    WHERE cp.property_id = property_assets.property_id
      AND cp.valid_to IS NULL
      AND c.user_id = (select auth.uid())));

-- 8. Diamond notification channels: the signing key is readable only by the server.
REVOKE SELECT ON public.diamond_notification_channels FROM authenticated, anon;
GRANT SELECT (id, label, kind, destination, events, enabled, created_by, created_at, updated_at)
  ON public.diamond_notification_channels TO authenticated;
GRANT ALL ON public.diamond_notification_channels TO service_role;