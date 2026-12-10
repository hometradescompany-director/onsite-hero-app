CREATE OR REPLACE FUNCTION public.active_organisation_id(_user_id uuid)
 RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
  SELECT c.organisation_id
    FROM public.organisation_active_context c
    JOIN public.organisation_memberships m
      ON m.organisation_id = c.organisation_id AND m.user_id = c.user_id AND m.state = 'active'
   WHERE c.user_id = _user_id
     AND (auth.uid() IS NULL OR _user_id = auth.uid())
$$;

CREATE OR REPLACE FUNCTION public.is_org_member(_user_id uuid, _org_id uuid)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
  SELECT (auth.uid() IS NULL OR _user_id = auth.uid()) AND EXISTS (
    SELECT 1 FROM public.organisation_memberships m
    WHERE m.user_id = _user_id AND m.organisation_id = _org_id AND m.state = 'active'
  )
$$;

CREATE OR REPLACE FUNCTION public.is_researcher(_user_id uuid)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
  SELECT (auth.uid() IS NULL OR _user_id = auth.uid()) AND EXISTS (
    SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = 'researcher'::app_role
  )
$$;

CREATE OR REPLACE FUNCTION public.entity_scope(_kind text, _id uuid)
 RETURNS TABLE(status text, organisation_id uuid)
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  _org uuid;
  _found boolean := false;
BEGIN
  IF _kind IS NULL OR _id IS NULL THEN
    RETURN QUERY SELECT 'null_input'::text, NULL::uuid; RETURN;
  END IF;

  CASE lower(_kind)
    WHEN 'customer' THEN
      SELECT true, c.organisation_id INTO _found, _org FROM public.customers c WHERE c.id = _id;
    WHEN 'legacy_customer' THEN
      SELECT true, c.organisation_id INTO _found, _org FROM public.customers c WHERE c.id = _id;
    WHEN 'property' THEN
      SELECT true, p.organisation_id INTO _found, _org FROM public.properties p WHERE p.id = _id;
    WHEN 'lead' THEN
      SELECT true, l.organisation_id INTO _found, _org FROM public.leads l WHERE l.id = _id;
    WHEN 'document', 'document_upload' THEN
      SELECT true, d.organisation_id INTO _found, _org FROM public.document_uploads d WHERE d.id = _id;
    WHEN 'job' THEN
      SELECT true, c.organisation_id INTO _found, _org FROM public.jobs j
        JOIN public.customers c ON c.id = j.customer_id WHERE j.id = _id;
    WHEN 'quote' THEN
      SELECT true, c.organisation_id INTO _found, _org FROM public.quotes q
        JOIN public.customers c ON c.id = q.customer_id WHERE q.id = _id;
    WHEN 'invoice' THEN
      SELECT true, c.organisation_id INTO _found, _org FROM public.invoices i
        JOIN public.customers c ON c.id = i.customer_id WHERE i.id = _id;
    WHEN 'communication' THEN
      SELECT true, c.organisation_id INTO _found, _org FROM public.communications m
        JOIN public.customers c ON c.id = m.customer_id WHERE m.id = _id;
    WHEN 'asset', 'property_asset' THEN
      SELECT true, p.organisation_id INTO _found, _org FROM public.property_assets a
        JOIN public.properties p ON p.id = a.property_id WHERE a.id = _id;
    ELSE
      RETURN QUERY SELECT 'unsupported_kind'::text, NULL::uuid; RETURN;
  END CASE;

  IF NOT COALESCE(_found, false) THEN
    RETURN QUERY SELECT 'missing_row'::text, NULL::uuid; RETURN;
  END IF;
  IF _org IS NULL THEN
    RETURN QUERY SELECT 'unresolved_owner'::text, NULL::uuid; RETURN;
  END IF;
  -- A signed-in caller only learns the owner of records in organisations they belong to.
  IF auth.uid() IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.organisation_memberships m
    WHERE m.user_id = auth.uid() AND m.organisation_id = _org AND m.state = 'active'
  ) THEN
    RETURN QUERY SELECT 'not_permitted'::text, NULL::uuid; RETURN;
  END IF;
  RETURN QUERY SELECT 'scoped'::text, _org;
END;
$function$;

DROP POLICY IF EXISTS "approvals insert by staff" ON public.approval_requests;
CREATE POLICY "approvals insert by staff" ON public.approval_requests
  FOR INSERT TO authenticated
  WITH CHECK (requested_by = auth.uid() AND public.is_staff(auth.uid()) AND status = 'pending');

DROP POLICY IF EXISTS "Members submit codex documents into their active organisation" ON public.codex_documents;
CREATE POLICY "Members submit codex documents into their active organisation" ON public.codex_documents
  FOR INSERT TO authenticated
  WITH CHECK (
    submitted_by = auth.uid()
    AND organization_id = public.active_organisation_id(auth.uid())
    AND status = 'refused'::codex_document_status
    AND (supersedes_id IS NULL OR EXISTS (
      SELECT 1 FROM public.codex_documents prior
      WHERE prior.id = codex_documents.supersedes_id AND prior.organization_id = codex_documents.organization_id))
  );

DROP POLICY IF EXISTS "Standing managed by admin or owner" ON public.steward_standing;
CREATE POLICY "Standing managed by admin or owner" ON public.steward_standing
  FOR ALL TO authenticated
  USING ((public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'owner'::app_role)) AND user_id <> auth.uid())
  WITH CHECK ((public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'owner'::app_role)) AND user_id <> auth.uid());

CREATE OR REPLACE FUNCTION public.guard_customer_public_token()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
BEGIN
  IF auth.uid() IS NULL THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.public_token := gen_random_uuid();
  ELSIF NEW.public_token IS DISTINCT FROM OLD.public_token
        AND coalesce(current_setting('atlas.portal_token_rotation', true), '') <> 'on' THEN
    RAISE EXCEPTION 'Portal links can only be changed by the rotation action';
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS guard_customer_public_token ON public.customers;
CREATE TRIGGER guard_customer_public_token BEFORE INSERT OR UPDATE ON public.customers
  FOR EACH ROW EXECUTE FUNCTION public.guard_customer_public_token();

CREATE OR REPLACE FUNCTION public.portal_customer_rotate_token(_customer_id uuid)
 RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE v_new uuid; v_actor uuid := auth.uid();
BEGIN
  IF NOT public.is_staff(v_actor) THEN RAISE EXCEPTION 'Forbidden'; END IF;
  PERFORM set_config('atlas.portal_token_rotation', 'on', true);
  v_new := gen_random_uuid();
  UPDATE public.customers SET public_token = v_new, updated_at = now() WHERE id = _customer_id;
  -- Previously shared quote links stop working with the customer link.
  UPDATE public.quotes SET public_token = gen_random_uuid()
   WHERE customer_id = _customer_id AND public_token IS NOT NULL;
  PERFORM set_config('atlas.portal_token_rotation', '', true);
  INSERT INTO public.system_events(name, pillar, cell_kind, cell_id, actor_user_id, payload)
    VALUES ('customer.portal_token_rotated','steward','customer',_customer_id::text, v_actor, '{}'::jsonb);
  RETURN v_new;
END $function$;
REVOKE ALL ON FUNCTION public.portal_customer_rotate_token(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.portal_customer_rotate_token(uuid) TO service_role;