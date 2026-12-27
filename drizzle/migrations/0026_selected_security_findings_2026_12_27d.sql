-- Selected security findings, 27 Dec 2026 (d).

-- 1. Usage ledger: the server records usage; signed-in sessions only read it.
DROP POLICY IF EXISTS cloud_usage_events_admin_insert ON public.cloud_usage_events;
REVOKE INSERT ON public.cloud_usage_events FROM authenticated, anon;

-- 2. Attachment files follow the organisation of the record they belong to.
DROP POLICY IF EXISTS "Staff read entity-attachments" ON storage.objects;
DROP POLICY IF EXISTS "Staff write entity-attachments" ON storage.objects;
DROP POLICY IF EXISTS "Staff update entity-attachments" ON storage.objects;
DROP POLICY IF EXISTS "Staff delete entity-attachments" ON storage.objects;
CREATE POLICY "Staff read entity-attachments" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'entity-attachments' AND (select public.is_staff((select auth.uid())))
  AND CASE WHEN (storage.foldername(name))[2] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
           THEN public.entity_in_active_org((storage.foldername(name))[1], ((storage.foldername(name))[2])::uuid)
           ELSE false END);
CREATE POLICY "Staff write entity-attachments" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'entity-attachments' AND (select public.is_staff((select auth.uid())))
  AND CASE WHEN (storage.foldername(name))[2] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
           THEN public.entity_in_active_org((storage.foldername(name))[1], ((storage.foldername(name))[2])::uuid)
           ELSE false END);
CREATE POLICY "Staff update entity-attachments" ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = 'entity-attachments' AND (select public.is_staff((select auth.uid())))
  AND CASE WHEN (storage.foldername(name))[2] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
           THEN public.entity_in_active_org((storage.foldername(name))[1], ((storage.foldername(name))[2])::uuid)
           ELSE false END) WITH CHECK (bucket_id = 'entity-attachments' AND (select public.is_staff((select auth.uid())))
  AND CASE WHEN (storage.foldername(name))[2] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
           THEN public.entity_in_active_org((storage.foldername(name))[1], ((storage.foldername(name))[2])::uuid)
           ELSE false END);
CREATE POLICY "Staff delete entity-attachments" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'entity-attachments' AND (select public.is_staff((select auth.uid())))
  AND CASE WHEN (storage.foldername(name))[2] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
           THEN public.entity_in_active_org((storage.foldername(name))[1], ((storage.foldername(name))[2])::uuid)
           ELSE false END);

-- 3. Sync reports are derived from the messages actually held, never from the writer.
CREATE OR REPLACE FUNCTION public.pin_communication_sync_facts()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
DECLARE _last timestamptz; _ext text; _n integer;
BEGIN
  IF coalesce(auth.role(), '') NOT IN ('authenticated', 'anon') THEN RETURN NEW; END IF;
  SELECT count(*)::int INTO _n FROM public.communications c
   WHERE c.customer_id = NEW.customer_id AND c.channel = NEW.channel AND c.source = NEW.source;
  SELECT c.occurred_at, c.external_id INTO _last, _ext FROM public.communications c
   WHERE c.customer_id = NEW.customer_id AND c.channel = NEW.channel AND c.source = NEW.source
   ORDER BY c.occurred_at DESC LIMIT 1;
  NEW.last_occurred_at := _last;
  NEW.last_external_id := _ext;
  NEW.imported_count := coalesce(_n, 0);
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS communication_sync_pin_facts ON public.communication_sync_state;
CREATE TRIGGER communication_sync_pin_facts BEFORE INSERT OR UPDATE ON public.communication_sync_state
  FOR EACH ROW EXECUTE FUNCTION public.pin_communication_sync_facts();

-- 4. Authorship is pinned to the signed-in writer.
DROP TRIGGER IF EXISTS device_alert_rules_pin_author ON public.device_alert_rules;
CREATE TRIGGER device_alert_rules_pin_author BEFORE INSERT OR UPDATE ON public.device_alert_rules
  FOR EACH ROW EXECUTE FUNCTION public.pin_row_author('created_by');
DROP TRIGGER IF EXISTS denial_alert_subscriptions_pin_author ON public.denial_alert_subscriptions;
CREATE TRIGGER denial_alert_subscriptions_pin_author BEFORE INSERT OR UPDATE ON public.denial_alert_subscriptions
  FOR EACH ROW EXECUTE FUNCTION public.pin_row_author('created_by');
DROP TRIGGER IF EXISTS customers_pin_author ON public.customers;
CREATE TRIGGER customers_pin_author BEFORE INSERT OR UPDATE ON public.customers
  FOR EACH ROW EXECUTE FUNCTION public.pin_row_author('created_by');
DROP TRIGGER IF EXISTS entity_notes_pin_author ON public.entity_notes;
CREATE TRIGGER entity_notes_pin_author BEFORE INSERT OR UPDATE ON public.entity_notes
  FOR EACH ROW EXECUTE FUNCTION public.pin_row_author('created_by');

CREATE OR REPLACE FUNCTION public.pin_row_editor()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN
  IF coalesce(auth.role(), '') NOT IN ('authenticated', 'anon') THEN RETURN NEW; END IF;
  NEW := jsonb_populate_record(NEW, jsonb_build_object(TG_ARGV[0], auth.uid()));
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS device_liveness_policies_pin_editor ON public.device_liveness_policies;
CREATE TRIGGER device_liveness_policies_pin_editor BEFORE INSERT OR UPDATE ON public.device_liveness_policies
  FOR EACH ROW EXECUTE FUNCTION public.pin_row_editor('updated_by');

-- 5. Nobody but an owner grants a role to themselves.
CREATE OR REPLACE FUNCTION public.guard_self_role_grant()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NEW.user_id = auth.uid()
     AND (TG_OP = 'INSERT' OR NEW.role IS DISTINCT FROM OLD.role OR NEW.user_id IS DISTINCT FROM OLD.user_id)
     AND NOT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'owner')
  THEN
    RAISE EXCEPTION 'You cannot grant a role to yourself' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS guard_self_role_grant ON public.user_roles;
CREATE TRIGGER guard_self_role_grant BEFORE INSERT OR UPDATE ON public.user_roles
  FOR EACH ROW EXECUTE FUNCTION public.guard_self_role_grant();

-- 6. Quote activity: customers record only customer actions, at the real time.
DROP TRIGGER IF EXISTS quote_actions_pin_created_at ON public.quote_actions;
CREATE TRIGGER quote_actions_pin_created_at BEFORE INSERT OR UPDATE ON public.quote_actions
  FOR EACH ROW EXECUTE FUNCTION public.pin_created_at();
DROP POLICY IF EXISTS qa_customer_insert ON public.quote_actions;
CREATE POLICY qa_customer_insert ON public.quote_actions FOR INSERT TO authenticated
  WITH CHECK (actor_id = (select auth.uid()) AND actor_role = 'customer'::app_role
    AND action IN ('accept', 'reject', 'renegotiate', 'request_changes', 'ask_question')
    AND EXISTS (SELECT 1 FROM public.quotes q JOIN public.customers c ON c.id = q.customer_id
                 WHERE q.id = quote_actions.quote_id AND c.user_id = (select auth.uid())));

-- 7. Release waves are written only by the server after it verifies the caller.
DROP POLICY IF EXISTS "staff manage release waves" ON public.entity_release_waves;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.entity_release_waves FROM authenticated, anon;
CREATE POLICY "staff read release waves" ON public.entity_release_waves FOR SELECT TO authenticated
  USING ((select public.is_staff((select auth.uid()))));

-- 8. Customers see only the options the portal would show them.
DROP POLICY IF EXISTS "Customers read options for their quote modules" ON public.module_options;
CREATE POLICY "Customers read options for their quote modules" ON public.module_options FOR SELECT TO authenticated
  USING (is_active AND customer_visible AND EXISTS (
    SELECT 1 FROM public.module_option_groups g
      JOIN public.quote_module_instances qmi ON qmi.quote_module_id = g.quote_module_id
      JOIN public.quotes q ON q.id = qmi.quote_id
      JOIN public.customers c ON c.id = q.customer_id
     WHERE g.id = module_options.option_group_id AND c.user_id = (select auth.uid())));

-- 9. Alert delivery contents are not readable by signed-in sessions.
REVOKE SELECT ON public.diamond_notification_deliveries FROM authenticated, anon;
GRANT SELECT (id, channel_id, event_name, status, detail, created_at) ON public.diamond_notification_deliveries TO authenticated;

-- 10. Ordinary approvals record the real decider and time.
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
    -- A signed-in decider is always recorded as themselves, at the moment of deciding.
    IF coalesce(auth.role(), '') IN ('authenticated', 'anon') THEN
      IF NEW.status IS DISTINCT FROM OLD.status THEN
        NEW.approver_id := auth.uid();
        NEW.decided_at := now();
      ELSE
        NEW.approver_id := OLD.approver_id;
        NEW.decided_at := OLD.decided_at;
      END IF;
    END IF;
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
