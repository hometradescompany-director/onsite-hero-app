-- =====================================================================
-- 1. ORGANISATION IDENTITY REGISTRY
-- =====================================================================
CREATE TABLE public.organisations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  legal_name text,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','archived')),
  is_synthetic boolean NOT NULL DEFAULT false,
  fixture_id text UNIQUE,
  source_seed text,
  period_start date,
  period_end date,
  timezone text NOT NULL DEFAULT 'Australia/Brisbane',
  currency text NOT NULL DEFAULT 'AUD',
  gst_rate numeric NOT NULL DEFAULT 0.10,
  notes text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.organisations TO authenticated;
GRANT ALL ON public.organisations TO service_role;
ALTER TABLE public.organisations ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.organisation_memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id uuid NOT NULL REFERENCES public.organisations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  role public.app_role NOT NULL DEFAULT 'tradie',
  state text NOT NULL DEFAULT 'active' CHECK (state IN ('active','inactive')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organisation_id, user_id)
);
GRANT SELECT ON public.organisation_memberships TO authenticated;
GRANT ALL ON public.organisation_memberships TO service_role;
ALTER TABLE public.organisation_memberships ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.organisation_active_context (
  user_id uuid PRIMARY KEY,
  organisation_id uuid NOT NULL REFERENCES public.organisations(id) ON DELETE CASCADE,
  switched_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.organisation_active_context TO authenticated;
GRANT ALL ON public.organisation_active_context TO service_role;
ALTER TABLE public.organisation_active_context ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER organisations_updated_at BEFORE UPDATE ON public.organisations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER organisation_memberships_updated_at BEFORE UPDATE ON public.organisation_memberships
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER organisation_active_context_updated_at BEFORE UPDATE ON public.organisation_active_context
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- =====================================================================
-- 2. TENANCY FUNCTIONS (security definer; no recursion into RLS)
-- =====================================================================
CREATE OR REPLACE FUNCTION public.is_org_member(_user_id uuid, _org_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.organisation_memberships m
    WHERE m.user_id = _user_id AND m.organisation_id = _org_id AND m.state = 'active'
  )
$$;

CREATE OR REPLACE FUNCTION public.active_organisation_id(_user_id uuid)
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT c.organisation_id
    FROM public.organisation_active_context c
    JOIN public.organisation_memberships m
      ON m.organisation_id = c.organisation_id
     AND m.user_id = c.user_id
     AND m.state = 'active'
   WHERE c.user_id = _user_id
$$;

-- True only for the caller's validated active organisation.
CREATE OR REPLACE FUNCTION public.in_active_org(_org_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT _org_id IS NOT NULL
     AND _org_id = public.active_organisation_id(auth.uid())
$$;

-- =====================================================================
-- 3. TENANT OWNERSHIP ON INDEPENDENT ROOTS ONLY
-- =====================================================================
ALTER TABLE public.customers  ADD COLUMN organisation_id uuid REFERENCES public.organisations(id);
ALTER TABLE public.properties ADD COLUMN organisation_id uuid REFERENCES public.organisations(id);
ALTER TABLE public.leads      ADD COLUMN organisation_id uuid REFERENCES public.organisations(id);
CREATE INDEX idx_customers_org  ON public.customers(organisation_id);
CREATE INDEX idx_properties_org ON public.properties(organisation_id);
CREATE INDEX idx_leads_org      ON public.leads(organisation_id);

-- Ownership derived through the customer root (jobs/quotes/invoices/...).
CREATE OR REPLACE FUNCTION public.customer_in_active_org(_customer_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.customers c
    WHERE c.id = _customer_id
      AND c.organisation_id = public.active_organisation_id(auth.uid())
  )
$$;

-- Legacy organisation: preserve, never orphan.
INSERT INTO public.organisations (slug, name, legal_name, is_synthetic, notes)
VALUES ('home-trades-co', 'Home Trades Co', 'Home Trades Co', false,
        'Legacy pre-tenancy Trade Hub operational data backfilled at multi-tenancy introduction.');

UPDATE public.customers  SET organisation_id = (SELECT id FROM public.organisations WHERE slug='home-trades-co') WHERE organisation_id IS NULL;
UPDATE public.properties SET organisation_id = (SELECT id FROM public.organisations WHERE slug='home-trades-co') WHERE organisation_id IS NULL;
UPDATE public.leads      SET organisation_id = (SELECT id FROM public.organisations WHERE slug='home-trades-co') WHERE organisation_id IS NULL;

-- Existing staff keep working: membership + starting context in the legacy org.
INSERT INTO public.organisation_memberships (organisation_id, user_id, role, state)
SELECT (SELECT id FROM public.organisations WHERE slug='home-trades-co'), ur.user_id, ur.role, 'active'
  FROM public.user_roles ur
 WHERE ur.role IN ('admin','owner','tradie','office','estimator','installer','apprentice')
ON CONFLICT (organisation_id, user_id) DO NOTHING;

INSERT INTO public.organisation_active_context (user_id, organisation_id)
SELECT m.user_id, m.organisation_id FROM public.organisation_memberships m
ON CONFLICT (user_id) DO NOTHING;

-- =====================================================================
-- 4. SWITCH ORGANISATION (membership-validated; emits a system event)
-- =====================================================================
CREATE OR REPLACE FUNCTION public.set_active_organisation(_org_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _uid uuid := auth.uid();
BEGIN
  IF _uid IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'not authenticated');
  END IF;
  IF NOT public.is_org_member(_uid, _org_id) THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'no active membership in that organisation');
  END IF;

  INSERT INTO public.organisation_active_context (user_id, organisation_id, switched_at)
  VALUES (_uid, _org_id, now())
  ON CONFLICT (user_id) DO UPDATE
    SET organisation_id = EXCLUDED.organisation_id, switched_at = now();

  INSERT INTO public.system_events (name, pillar, actor_user_id, cell_kind, cell_id, payload, occurred_at)
  VALUES ('organisation.context.switched', 'operations', _uid, 'organisation', _org_id,
          jsonb_build_object('organisation_id', _org_id), now());

  RETURN jsonb_build_object('ok', true, 'organisation_id', _org_id);
END
$$;
REVOKE ALL ON FUNCTION public.set_active_organisation(uuid) FROM public;
GRANT EXECUTE ON FUNCTION public.set_active_organisation(uuid) TO authenticated;

-- =====================================================================
-- 5. POLICIES ON THE NEW TABLES
-- =====================================================================
CREATE POLICY organisations_member_read ON public.organisations
  FOR SELECT TO authenticated USING (public.is_org_member(auth.uid(), id));
CREATE POLICY organisations_admin_manage ON public.organisations
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY memberships_self_read ON public.organisation_memberships
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY memberships_admin_manage ON public.organisation_memberships
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY active_context_self_read ON public.organisation_active_context
  FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY active_context_self_write ON public.organisation_active_context
  FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid() AND public.is_org_member(auth.uid(), organisation_id));

-- =====================================================================
-- 6. REWORK OPERATIONAL POLICIES: STAFF ACCESS IS TENANT-CONTEXT SCOPED
--    (customer self-access policies are left untouched)
-- =====================================================================
DROP POLICY IF EXISTS customers_staff_all ON public.customers;
CREATE POLICY customers_org_staff_all ON public.customers
  FOR ALL TO authenticated
  USING (public.is_staff(auth.uid()) AND public.in_active_org(organisation_id))
  WITH CHECK (public.is_staff(auth.uid()) AND public.in_active_org(organisation_id));

DROP POLICY IF EXISTS leads_staff_all ON public.leads;
CREATE POLICY leads_org_staff_all ON public.leads
  FOR ALL TO authenticated
  USING (public.is_staff(auth.uid()) AND public.in_active_org(organisation_id))
  WITH CHECK (public.is_staff(auth.uid()) AND public.in_active_org(organisation_id));

DROP POLICY IF EXISTS "Staff can delete properties" ON public.properties;
DROP POLICY IF EXISTS "Staff can insert properties" ON public.properties;
DROP POLICY IF EXISTS "Staff can update properties" ON public.properties;
DROP POLICY IF EXISTS "Staff or linked customer can view properties" ON public.properties;
CREATE POLICY properties_org_staff_all ON public.properties
  FOR ALL TO authenticated
  USING (public.is_staff(auth.uid()) AND public.in_active_org(organisation_id))
  WITH CHECK (public.is_staff(auth.uid()) AND public.in_active_org(organisation_id));
CREATE POLICY properties_customer_read ON public.properties
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.customer_properties cp
      JOIN public.customers c ON c.id = cp.customer_id
     WHERE cp.property_id = properties.id AND cp.valid_to IS NULL AND c.user_id = auth.uid()
  ));

DROP POLICY IF EXISTS "Staff can delete customer_properties" ON public.customer_properties;
DROP POLICY IF EXISTS "Staff can insert customer_properties" ON public.customer_properties;
DROP POLICY IF EXISTS "Staff can update customer_properties" ON public.customer_properties;
DROP POLICY IF EXISTS "Staff or owning customer can view customer_properties" ON public.customer_properties;
CREATE POLICY customer_properties_org_staff_all ON public.customer_properties
  FOR ALL TO authenticated
  USING (public.is_staff(auth.uid()) AND public.customer_in_active_org(customer_id))
  WITH CHECK (public.is_staff(auth.uid()) AND public.customer_in_active_org(customer_id));
CREATE POLICY customer_properties_customer_read ON public.customer_properties
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.customers c WHERE c.id = customer_properties.customer_id AND c.user_id = auth.uid()));

DROP POLICY IF EXISTS jobs_staff_all ON public.jobs;
CREATE POLICY jobs_org_staff_all ON public.jobs
  FOR ALL TO authenticated
  USING (public.is_staff(auth.uid()) AND public.customer_in_active_org(customer_id))
  WITH CHECK (public.is_staff(auth.uid()) AND public.customer_in_active_org(customer_id));

DROP POLICY IF EXISTS quotes_staff_all ON public.quotes;
CREATE POLICY quotes_org_staff_all ON public.quotes
  FOR ALL TO authenticated
  USING (public.is_staff(auth.uid()) AND public.customer_in_active_org(customer_id))
  WITH CHECK (public.is_staff(auth.uid()) AND public.customer_in_active_org(customer_id));

DROP POLICY IF EXISTS invoices_staff_all ON public.invoices;
CREATE POLICY invoices_org_staff_all ON public.invoices
  FOR ALL TO authenticated
  USING (public.is_staff(auth.uid()) AND public.customer_in_active_org(customer_id))
  WITH CHECK (public.is_staff(auth.uid()) AND public.customer_in_active_org(customer_id));

DROP POLICY IF EXISTS invoice_payments_staff_all ON public.invoice_payments;
CREATE POLICY invoice_payments_org_staff_all ON public.invoice_payments
  FOR ALL TO authenticated
  USING (public.is_staff(auth.uid()) AND EXISTS (
    SELECT 1 FROM public.invoices i WHERE i.id = invoice_payments.invoice_id
      AND public.customer_in_active_org(i.customer_id)))
  WITH CHECK (public.is_staff(auth.uid()) AND EXISTS (
    SELECT 1 FROM public.invoices i WHERE i.id = invoice_payments.invoice_id
      AND public.customer_in_active_org(i.customer_id)));

DROP POLICY IF EXISTS photos_staff_all ON public.job_photos;
CREATE POLICY job_photos_org_staff_all ON public.job_photos
  FOR ALL TO authenticated
  USING (public.is_staff(auth.uid()) AND EXISTS (
    SELECT 1 FROM public.jobs j WHERE j.id = job_photos.job_id
      AND public.customer_in_active_org(j.customer_id)))
  WITH CHECK (public.is_staff(auth.uid()) AND EXISTS (
    SELECT 1 FROM public.jobs j WHERE j.id = job_photos.job_id
      AND public.customer_in_active_org(j.customer_id)));

DROP POLICY IF EXISTS comm_staff_all ON public.communications;
CREATE POLICY communications_org_staff_all ON public.communications
  FOR ALL TO authenticated
  USING (public.is_staff(auth.uid()) AND public.customer_in_active_org(customer_id))
  WITH CHECK (public.is_staff(auth.uid()) AND public.customer_in_active_org(customer_id));

-- =====================================================================
-- 7. FIXTURE INGESTION LEDGER (extends existing migration machinery)
-- =====================================================================
ALTER TABLE public.migration_batches
  ADD COLUMN organisation_id uuid REFERENCES public.organisations(id),
  ADD COLUMN fixture_id text,
  ADD COLUMN source_name text,
  ADD COLUMN source_seed text,
  ADD COLUMN source_period_start date,
  ADD COLUMN source_period_end date,
  ADD COLUMN is_synthetic boolean NOT NULL DEFAULT false,
  ADD COLUMN manifest jsonb,
  ADD COLUMN payload_checksum text;
CREATE UNIQUE INDEX idx_migration_batches_fixture ON public.migration_batches(fixture_id) WHERE fixture_id IS NOT NULL;

ALTER TABLE public.migration_entity_map
  ADD COLUMN organisation_id uuid REFERENCES public.organisations(id),
  ADD COLUMN source_fixture_id text,
  ADD COLUMN source_occurred_at timestamptz,
  ADD COLUMN payload_checksum text,
  ADD COLUMN absence_reason text;
CREATE INDEX idx_migration_entity_map_fixture ON public.migration_entity_map(source_fixture_id);