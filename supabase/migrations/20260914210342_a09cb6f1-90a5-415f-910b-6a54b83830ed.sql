-- P0 polymorphic scope hardening.
-- Invariant: unknown / unsupported / missing / unresolved is NEVER Atlas-global.
-- Scope resolution becomes typed so a NULL organisation can no longer mean both
-- "shared by everyone" and "we could not work it out".

-- 1. Typed resolver. Status is one of:
--      'scoped'            -> organisation_id is a real business owner
--      'global'            -> explicitly recognised Atlas-wide entity kind
--      'unsupported_kind'  -> kind is not known to the scope model
--      'missing_row'       -> supported kind, but no such row
--      'unresolved_owner'  -> row exists, but its organisation cannot be resolved
--      'null_input'        -> kind or id was NULL
CREATE OR REPLACE FUNCTION public.entity_scope(_kind text, _id uuid)
RETURNS TABLE (status text, organisation_id uuid)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _org uuid;
  _found boolean := false;
BEGIN
  IF _kind IS NULL OR _id IS NULL THEN
    RETURN QUERY SELECT 'null_input'::text, NULL::uuid; RETURN;
  END IF;

  -- Explicit Atlas-global extension point. No entity kind is recognised as
  -- Atlas-global today; adding one here is a deliberate, reviewable act.
  -- IF lower(_kind) IN (<global kinds>) THEN
  --   RETURN QUERY SELECT 'global'::text, NULL::uuid; RETURN;
  -- END IF;

  CASE lower(_kind)
    WHEN 'customer' THEN
      SELECT true, c.organisation_id INTO _found, _org FROM public.customers c WHERE c.id = _id;
    -- Historical lineage: imported_from_legacy edges carry to_kind='legacy_customer'
    -- with to_id equal to the canonical customer id. Scope through that customer;
    -- if it is gone, fail closed rather than treating the edge as global.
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
  RETURN QUERY SELECT 'scoped'::text, _org;
END;
$$;

-- 2. Signature preserved for existing callers. A non-NULL result now means
--    exactly one thing: a resolved business owner. NULL means "not scoped",
--    and callers must consult entity_scope() to learn why.
CREATE OR REPLACE FUNCTION public.entity_organisation_id(_kind text, _id uuid)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT s.organisation_id FROM public.entity_scope(_kind, _id) s WHERE s.status = 'scoped';
$$;

-- 3. RLS predicate: fail closed. Only a row resolved to the caller's active
--    organisation, or an explicitly recognised global entity, is visible.
--    Unsupported kinds and missing ids return false instead of raising.
CREATE OR REPLACE FUNCTION public.entity_in_active_org(_kind text, _id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT CASE
       WHEN s.status = 'global' THEN true
       WHEN s.status = 'scoped'
         THEN s.organisation_id = public.active_organisation_id(auth.uid())
       ELSE false
     END
     FROM public.entity_scope(_kind, _id) s),
    false);
$$;

-- 4. Relationship writes: refuse unresolved endpoints and cross-organisation
--    edges alike. The trigger path binds every role, service_role included.
CREATE OR REPLACE FUNCTION public.guard_entity_relationship_org()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _from record;
  _to record;
BEGIN
  SELECT * INTO _from FROM public.entity_scope(NEW.from_kind, NEW.from_id);
  SELECT * INTO _to   FROM public.entity_scope(NEW.to_kind,   NEW.to_id);

  IF _from.status NOT IN ('scoped', 'global') THEN
    RAISE EXCEPTION 'relationship refused: from % % is % (unknown scope is not Atlas-global)',
      NEW.from_kind, NEW.from_id, _from.status USING ERRCODE = 'check_violation';
  END IF;
  IF _to.status NOT IN ('scoped', 'global') THEN
    RAISE EXCEPTION 'relationship refused: to % % is % (unknown scope is not Atlas-global)',
      NEW.to_kind, NEW.to_id, _to.status USING ERRCODE = 'check_violation';
  END IF;

  PERFORM public.assert_same_organisation(_from.organisation_id, _to.organisation_id);
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.entity_scope(text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.entity_scope(text, uuid) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.entity_organisation_id(text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.entity_organisation_id(text, uuid) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.entity_in_active_org(text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.entity_in_active_org(text, uuid) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.guard_entity_relationship_org() FROM PUBLIC, anon, authenticated;