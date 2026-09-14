
-- 1. Polymorphic organisation resolver. Returns NULL for Atlas-global or
-- shared-catalog kinds so they remain unscoped (typed "no business owner"),
-- never accidentally tenant-scoped.
CREATE OR REPLACE FUNCTION public.entity_organisation_id(_kind text, _id uuid)
RETURNS uuid
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _org uuid;
BEGIN
  IF _id IS NULL OR _kind IS NULL THEN RETURN NULL; END IF;

  CASE lower(_kind)
    WHEN 'customer' THEN
      SELECT organisation_id INTO _org FROM public.customers WHERE id = _id;
    WHEN 'property' THEN
      SELECT organisation_id INTO _org FROM public.properties WHERE id = _id;
    WHEN 'lead' THEN
      SELECT organisation_id INTO _org FROM public.leads WHERE id = _id;
    WHEN 'document', 'document_upload' THEN
      SELECT organisation_id INTO _org FROM public.document_uploads WHERE id = _id;
    WHEN 'job' THEN
      SELECT c.organisation_id INTO _org FROM public.jobs j
        JOIN public.customers c ON c.id = j.customer_id WHERE j.id = _id;
    WHEN 'quote' THEN
      SELECT c.organisation_id INTO _org FROM public.quotes q
        JOIN public.customers c ON c.id = q.customer_id WHERE q.id = _id;
    WHEN 'invoice' THEN
      SELECT c.organisation_id INTO _org FROM public.invoices i
        JOIN public.customers c ON c.id = i.customer_id WHERE i.id = _id;
    WHEN 'communication' THEN
      SELECT c.organisation_id INTO _org FROM public.communications m
        JOIN public.customers c ON c.id = m.customer_id WHERE m.id = _id;
    WHEN 'asset', 'property_asset' THEN
      SELECT p.organisation_id INTO _org FROM public.property_assets a
        JOIN public.properties p ON p.id = a.property_id WHERE a.id = _id;
    ELSE
      _org := NULL;
  END CASE;

  RETURN _org;
END;
$$;

-- 2. Access predicate: unowned (Atlas-global) rows stay visible to staff;
-- business-owned rows are confined to the caller's active organisation.
CREATE OR REPLACE FUNCTION public.entity_in_active_org(_kind text, _id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE
    WHEN public.entity_organisation_id(_kind, _id) IS NULL THEN true
    ELSE public.entity_organisation_id(_kind, _id) = public.active_organisation_id(auth.uid())
  END;
$$;

REVOKE ALL ON FUNCTION public.entity_organisation_id(text, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.entity_in_active_org(text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.entity_organisation_id(text, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.entity_in_active_org(text, uuid) TO authenticated, service_role;

-- 3. Replace unscoped staff surfaces on the polymorphic tables.
DROP POLICY IF EXISTS "Staff manage entity_notes" ON public.entity_notes;
CREATE POLICY "staff manage entity_notes in active org" ON public.entity_notes
  FOR ALL TO authenticated
  USING (is_staff(auth.uid()) AND public.entity_in_active_org(entity_kind, entity_id))
  WITH CHECK (is_staff(auth.uid()) AND public.entity_in_active_org(entity_kind, entity_id));

DROP POLICY IF EXISTS "Staff manage entity_attachments" ON public.entity_attachments;
CREATE POLICY "staff manage entity_attachments in active org" ON public.entity_attachments
  FOR ALL TO authenticated
  USING (is_staff(auth.uid()) AND public.entity_in_active_org(entity_kind, entity_id))
  WITH CHECK (is_staff(auth.uid()) AND public.entity_in_active_org(entity_kind, entity_id));

DROP POLICY IF EXISTS "Staff manage entity_tags" ON public.entity_tags;
CREATE POLICY "staff manage entity_tags in active org" ON public.entity_tags
  FOR ALL TO authenticated
  USING (is_staff(auth.uid()) AND public.entity_in_active_org(entity_type, entity_id))
  WITH CHECK (is_staff(auth.uid()) AND public.entity_in_active_org(entity_type, entity_id));

DROP POLICY IF EXISTS "staff read attrs" ON public.entity_attributes;
DROP POLICY IF EXISTS "staff write attrs" ON public.entity_attributes;
DROP POLICY IF EXISTS "staff update attrs" ON public.entity_attributes;
DROP POLICY IF EXISTS "staff delete attrs" ON public.entity_attributes;
CREATE POLICY "staff manage entity_attributes in active org" ON public.entity_attributes
  FOR ALL TO authenticated
  USING (is_staff(auth.uid()) AND public.entity_in_active_org(entity_kind, entity_id))
  WITH CHECK (is_staff(auth.uid()) AND public.entity_in_active_org(entity_kind, entity_id));

DROP POLICY IF EXISTS "staff read edges" ON public.entity_relationships;
DROP POLICY IF EXISTS "staff write edges" ON public.entity_relationships;
DROP POLICY IF EXISTS "staff update edges" ON public.entity_relationships;
DROP POLICY IF EXISTS "staff delete edges" ON public.entity_relationships;
CREATE POLICY "staff manage entity_relationships in active org" ON public.entity_relationships
  FOR ALL TO authenticated
  USING (
    is_staff(auth.uid())
    AND public.entity_in_active_org(from_kind, from_id)
    AND public.entity_in_active_org(to_kind, to_id)
  )
  WITH CHECK (
    is_staff(auth.uid())
    AND public.entity_in_active_org(from_kind, from_id)
    AND public.entity_in_active_org(to_kind, to_id)
  );

-- 4. Database-level cross-organisation guards. These run for EVERY writer,
-- including service_role / the privileged fixture importer.
CREATE OR REPLACE FUNCTION public.assert_same_organisation(VARIADIC _orgs uuid[])
RETURNS void
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public
AS $$
DECLARE
  _distinct uuid[];
BEGIN
  SELECT array_agg(DISTINCT o) INTO _distinct
  FROM unnest(_orgs) AS o WHERE o IS NOT NULL;
  IF _distinct IS NOT NULL AND array_length(_distinct, 1) > 1 THEN
    RAISE EXCEPTION 'cross-organisation reference refused: record spans organisations %', _distinct
      USING ERRCODE = 'check_violation';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.guard_entity_relationship_org()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM public.assert_same_organisation(
    public.entity_organisation_id(NEW.from_kind, NEW.from_id),
    public.entity_organisation_id(NEW.to_kind, NEW.to_id)
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS guard_entity_relationship_org ON public.entity_relationships;
CREATE TRIGGER guard_entity_relationship_org
  BEFORE INSERT OR UPDATE ON public.entity_relationships
  FOR EACH ROW EXECUTE FUNCTION public.guard_entity_relationship_org();

CREATE OR REPLACE FUNCTION public.guard_record_org_coherence()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _orgs uuid[] := ARRAY[]::uuid[];
  _rec jsonb := to_jsonb(NEW);
BEGIN
  IF _rec ? 'organisation_id' AND (_rec->>'organisation_id') IS NOT NULL THEN
    _orgs := _orgs || (_rec->>'organisation_id')::uuid;
  END IF;
  IF _rec ? 'customer_id' AND (_rec->>'customer_id') IS NOT NULL THEN
    _orgs := _orgs || public.entity_organisation_id('customer', (_rec->>'customer_id')::uuid);
  END IF;
  IF _rec ? 'property_id' AND (_rec->>'property_id') IS NOT NULL THEN
    _orgs := _orgs || public.entity_organisation_id('property', (_rec->>'property_id')::uuid);
  END IF;
  IF _rec ? 'quote_id' AND (_rec->>'quote_id') IS NOT NULL THEN
    _orgs := _orgs || public.entity_organisation_id('quote', (_rec->>'quote_id')::uuid);
  END IF;
  IF _rec ? 'job_id' AND (_rec->>'job_id') IS NOT NULL THEN
    _orgs := _orgs || public.entity_organisation_id('job', (_rec->>'job_id')::uuid);
  END IF;
  IF _rec ? 'invoice_id' AND (_rec->>'invoice_id') IS NOT NULL THEN
    _orgs := _orgs || public.entity_organisation_id('invoice', (_rec->>'invoice_id')::uuid);
  END IF;

  PERFORM public.assert_same_organisation(VARIADIC _orgs);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS guard_org_coherence ON public.jobs;
CREATE TRIGGER guard_org_coherence BEFORE INSERT OR UPDATE ON public.jobs
  FOR EACH ROW EXECUTE FUNCTION public.guard_record_org_coherence();
DROP TRIGGER IF EXISTS guard_org_coherence ON public.quotes;
CREATE TRIGGER guard_org_coherence BEFORE INSERT OR UPDATE ON public.quotes
  FOR EACH ROW EXECUTE FUNCTION public.guard_record_org_coherence();
DROP TRIGGER IF EXISTS guard_org_coherence ON public.invoices;
CREATE TRIGGER guard_org_coherence BEFORE INSERT OR UPDATE ON public.invoices
  FOR EACH ROW EXECUTE FUNCTION public.guard_record_org_coherence();
DROP TRIGGER IF EXISTS guard_org_coherence ON public.communications;
CREATE TRIGGER guard_org_coherence BEFORE INSERT OR UPDATE ON public.communications
  FOR EACH ROW EXECUTE FUNCTION public.guard_record_org_coherence();
DROP TRIGGER IF EXISTS guard_org_coherence ON public.customer_properties;
CREATE TRIGGER guard_org_coherence BEFORE INSERT OR UPDATE ON public.customer_properties
  FOR EACH ROW EXECUTE FUNCTION public.guard_record_org_coherence();
DROP TRIGGER IF EXISTS guard_org_coherence ON public.document_uploads;
CREATE TRIGGER guard_org_coherence BEFORE INSERT OR UPDATE ON public.document_uploads
  FOR EACH ROW EXECUTE FUNCTION public.guard_record_org_coherence();
DROP TRIGGER IF EXISTS guard_org_coherence ON public.leads;
CREATE TRIGGER guard_org_coherence BEFORE INSERT OR UPDATE ON public.leads
  FOR EACH ROW EXECUTE FUNCTION public.guard_record_org_coherence();
