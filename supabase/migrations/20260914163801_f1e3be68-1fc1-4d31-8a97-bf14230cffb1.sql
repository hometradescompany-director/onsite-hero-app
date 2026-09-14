-- =====================================================================
-- 1. RELATIONSHIP TRAVERSAL HELPERS (one per missing traversal root)
-- =====================================================================
CREATE OR REPLACE FUNCTION public.job_in_active_org(_job_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.jobs j WHERE j.id = _job_id AND public.customer_in_active_org(j.customer_id))
$$;

CREATE OR REPLACE FUNCTION public.quote_in_active_org(_quote_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.quotes q WHERE q.id = _quote_id AND public.customer_in_active_org(q.customer_id))
$$;

CREATE OR REPLACE FUNCTION public.invoice_in_active_org(_invoice_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.invoices i WHERE i.id = _invoice_id AND public.customer_in_active_org(i.customer_id))
$$;

CREATE OR REPLACE FUNCTION public.property_in_active_org(_property_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.properties p WHERE p.id = _property_id AND public.in_active_org(p.organisation_id))
$$;

CREATE OR REPLACE FUNCTION public.communication_in_active_org(_communication_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.communications c WHERE c.id = _communication_id AND public.customer_in_active_org(c.customer_id))
$$;

CREATE OR REPLACE FUNCTION public.quote_instance_in_active_org(_instance_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.quote_module_instances qmi
                  WHERE qmi.id = _instance_id AND public.quote_in_active_org(qmi.quote_id))
$$;

-- =====================================================================
-- 2. INDEPENDENT ROOTS THAT CANNOT DERIVE OWNERSHIP
--    document_uploads: intake can arrive before it is filed against a
--    customer/job/quote/invoice/property, so it owns its tenant directly.
--    invoice_reminder_policies: per-business configuration, no relation.
--    migration ledger: already has organisation_id; backfill legacy.
-- =====================================================================
ALTER TABLE public.document_uploads ADD COLUMN organisation_id uuid REFERENCES public.organisations(id);
ALTER TABLE public.invoice_reminder_policies ADD COLUMN organisation_id uuid REFERENCES public.organisations(id);
CREATE INDEX idx_document_uploads_org ON public.document_uploads(organisation_id);
CREATE INDEX idx_invoice_reminder_policies_org ON public.invoice_reminder_policies(organisation_id);

UPDATE public.document_uploads          SET organisation_id = (SELECT id FROM public.organisations WHERE slug='home-trades-co') WHERE organisation_id IS NULL;
UPDATE public.invoice_reminder_policies SET organisation_id = (SELECT id FROM public.organisations WHERE slug='home-trades-co') WHERE organisation_id IS NULL;
UPDATE public.migration_batches         SET organisation_id = (SELECT id FROM public.organisations WHERE slug='home-trades-co') WHERE organisation_id IS NULL;
UPDATE public.migration_entity_map      SET organisation_id = (SELECT id FROM public.organisations WHERE slug='home-trades-co') WHERE organisation_id IS NULL;

CREATE OR REPLACE FUNCTION public.document_upload_in_active_org(_document_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.document_uploads d WHERE d.id = _document_id AND public.in_active_org(d.organisation_id))
$$;

-- =====================================================================
-- 3. CUSTOMER-DERIVED LEAVES
-- =====================================================================
DROP POLICY IF EXISTS msg_staff_all ON public.messages;
CREATE POLICY messages_org_staff_all ON public.messages FOR ALL TO authenticated
  USING (public.is_staff(auth.uid()) AND public.customer_in_active_org(customer_id))
  WITH CHECK (public.is_staff(auth.uid()) AND public.customer_in_active_org(customer_id));

DROP POLICY IF EXISTS docs_staff_all ON public.job_documents;
CREATE POLICY job_documents_org_staff_all ON public.job_documents FOR ALL TO authenticated
  USING (public.is_staff(auth.uid()) AND public.customer_in_active_org(customer_id))
  WITH CHECK (public.is_staff(auth.uid()) AND public.customer_in_active_org(customer_id));

DROP POLICY IF EXISTS mr_staff_all ON public.maintenance_records;
CREATE POLICY maintenance_records_org_staff_all ON public.maintenance_records FOR ALL TO authenticated
  USING (public.is_staff(auth.uid()) AND public.customer_in_active_org(customer_id))
  WITH CHECK (public.is_staff(auth.uid()) AND public.customer_in_active_org(customer_id));

DROP POLICY IF EXISTS rs_staff_all ON public.recurring_schedules;
CREATE POLICY recurring_schedules_org_staff_all ON public.recurring_schedules FOR ALL TO authenticated
  USING (public.is_staff(auth.uid()) AND public.customer_in_active_org(customer_id))
  WITH CHECK (public.is_staff(auth.uid()) AND public.customer_in_active_org(customer_id));

DROP POLICY IF EXISTS ir_staff_all ON public.inspiration_requests;
CREATE POLICY inspiration_requests_org_staff_all ON public.inspiration_requests FOR ALL TO authenticated
  USING (public.is_staff(auth.uid()) AND public.customer_in_active_org(customer_id))
  WITH CHECK (public.is_staff(auth.uid()) AND public.customer_in_active_org(customer_id));

DROP POLICY IF EXISTS comm_sync_staff_all ON public.communication_sync_state;
CREATE POLICY communication_sync_org_staff_all ON public.communication_sync_state FOR ALL TO authenticated
  USING (public.is_staff(auth.uid()) AND public.customer_in_active_org(customer_id))
  WITH CHECK (public.is_staff(auth.uid()) AND public.customer_in_active_org(customer_id));

DROP POLICY IF EXISTS comm_links_staff_all ON public.communication_links;
CREATE POLICY communication_links_org_staff_all ON public.communication_links FOR ALL TO authenticated
  USING (public.is_staff(auth.uid()) AND public.communication_in_active_org(communication_id))
  WITH CHECK (public.is_staff(auth.uid()) AND public.communication_in_active_org(communication_id));

-- =====================================================================
-- 4. JOB-, QUOTE- AND INVOICE-DERIVED LEAVES
-- =====================================================================
DROP POLICY IF EXISTS jc_staff_all ON public.job_costs;
CREATE POLICY job_costs_org_staff_all ON public.job_costs FOR ALL TO authenticated
  USING (public.is_staff(auth.uid()) AND public.job_in_active_org(job_id))
  WITH CHECK (public.is_staff(auth.uid()) AND public.job_in_active_org(job_id));

DROP POLICY IF EXISTS qa_staff_all ON public.quote_actions;
CREATE POLICY quote_actions_org_staff_all ON public.quote_actions FOR ALL TO authenticated
  USING (public.is_staff(auth.uid()) AND public.quote_in_active_org(quote_id))
  WITH CHECK (public.is_staff(auth.uid()) AND public.quote_in_active_org(quote_id));

DROP POLICY IF EXISTS qli_staff_all ON public.quote_line_items;
CREATE POLICY quote_line_items_org_staff_all ON public.quote_line_items FOR ALL TO authenticated
  USING (public.is_staff(auth.uid()) AND public.quote_in_active_org(quote_id))
  WITH CHECK (public.is_staff(auth.uid()) AND public.quote_in_active_org(quote_id));

DROP POLICY IF EXISTS lic_staff_all ON public.line_item_comments;
CREATE POLICY line_item_comments_org_staff_all ON public.line_item_comments FOR ALL TO authenticated
  USING (public.is_staff(auth.uid()) AND public.quote_in_active_org(quote_id))
  WITH CHECK (public.is_staff(auth.uid()) AND public.quote_in_active_org(quote_id));

DROP POLICY IF EXISTS qv_staff_all ON public.quote_versions;
CREATE POLICY quote_versions_org_staff_all ON public.quote_versions FOR ALL TO authenticated
  USING (public.is_staff(auth.uid()) AND public.quote_in_active_org(quote_id))
  WITH CHECK (public.is_staff(auth.uid()) AND public.quote_in_active_org(quote_id));

DROP POLICY IF EXISTS "Staff read snapshots" ON public.quote_snapshots;
CREATE POLICY quote_snapshots_org_staff_read ON public.quote_snapshots FOR SELECT TO authenticated
  USING (public.is_staff(auth.uid()) AND public.quote_in_active_org(quote_id));

DROP POLICY IF EXISTS "Staff manage quote_module_instances" ON public.quote_module_instances;
CREATE POLICY quote_module_instances_org_staff_all ON public.quote_module_instances FOR ALL TO authenticated
  USING (public.is_staff(auth.uid()) AND public.quote_in_active_org(quote_id))
  WITH CHECK (public.is_staff(auth.uid()) AND public.quote_in_active_org(quote_id));

DROP POLICY IF EXISTS "Staff manage quote_module_option_selections" ON public.quote_module_option_selections;
CREATE POLICY quote_module_selections_org_staff_all ON public.quote_module_option_selections FOR ALL TO authenticated
  USING (public.is_staff(auth.uid()) AND public.quote_instance_in_active_org(instance_id))
  WITH CHECK (public.is_staff(auth.uid()) AND public.quote_instance_in_active_org(instance_id));

DROP POLICY IF EXISTS invoice_reminder_log_staff_all ON public.invoice_reminder_log;
CREATE POLICY invoice_reminder_log_org_staff_all ON public.invoice_reminder_log FOR ALL TO authenticated
  USING (public.is_staff(auth.uid()) AND public.invoice_in_active_org(invoice_id))
  WITH CHECK (public.is_staff(auth.uid()) AND public.invoice_in_active_org(invoice_id));

DROP POLICY IF EXISTS invoice_reminder_policies_staff_all ON public.invoice_reminder_policies;
CREATE POLICY invoice_reminder_policies_org_staff_all ON public.invoice_reminder_policies FOR ALL TO authenticated
  USING (public.is_staff(auth.uid()) AND public.in_active_org(organisation_id))
  WITH CHECK (public.is_staff(auth.uid()) AND public.in_active_org(organisation_id));

-- =====================================================================
-- 5. PROPERTY-DERIVED LEAVES (customer self-access preserved verbatim)
-- =====================================================================
DROP POLICY IF EXISTS "Staff can delete property_assets" ON public.property_assets;
DROP POLICY IF EXISTS "Staff can insert property_assets" ON public.property_assets;
DROP POLICY IF EXISTS "Staff can update property_assets" ON public.property_assets;
DROP POLICY IF EXISTS "Staff or owning customer can view property_assets" ON public.property_assets;
CREATE POLICY property_assets_org_staff_all ON public.property_assets FOR ALL TO authenticated
  USING (public.is_staff(auth.uid()) AND public.property_in_active_org(property_id))
  WITH CHECK (public.is_staff(auth.uid()) AND public.property_in_active_org(property_id));
CREATE POLICY property_assets_customer_read ON public.property_assets FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.customer_properties cp JOIN public.customers c ON c.id = cp.customer_id
                  WHERE cp.property_id = property_assets.property_id AND c.user_id = auth.uid()));

DROP POLICY IF EXISTS "Staff can delete property_components" ON public.property_components;
DROP POLICY IF EXISTS "Staff can insert property_components" ON public.property_components;
DROP POLICY IF EXISTS "Staff can update property_components" ON public.property_components;
DROP POLICY IF EXISTS "Staff or owning customer can view property_components" ON public.property_components;
CREATE POLICY property_components_org_staff_all ON public.property_components FOR ALL TO authenticated
  USING (public.is_staff(auth.uid()) AND public.property_in_active_org(property_id))
  WITH CHECK (public.is_staff(auth.uid()) AND public.property_in_active_org(property_id));
CREATE POLICY property_components_customer_read ON public.property_components FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.customer_properties cp JOIN public.customers c ON c.id = cp.customer_id
                  WHERE cp.property_id = property_components.property_id AND c.user_id = auth.uid()));

-- =====================================================================
-- 6. DOCUMENT INTAKE + IMPORT LEDGER
-- =====================================================================
DROP POLICY IF EXISTS du_staff_all ON public.document_uploads;
CREATE POLICY document_uploads_org_staff_all ON public.document_uploads FOR ALL TO authenticated
  USING (public.is_staff(auth.uid()) AND public.in_active_org(organisation_id))
  WITH CHECK (public.is_staff(auth.uid()) AND public.in_active_org(organisation_id));

DROP POLICY IF EXISTS ri_staff_all ON public.receipt_items;
CREATE POLICY receipt_items_org_staff_all ON public.receipt_items FOR ALL TO authenticated
  USING (public.is_staff(auth.uid()) AND public.document_upload_in_active_org(document_id))
  WITH CHECK (public.is_staff(auth.uid()) AND public.document_upload_in_active_org(document_id));

DROP POLICY IF EXISTS "Staff manage migration_batches" ON public.migration_batches;
CREATE POLICY migration_batches_org_staff_all ON public.migration_batches FOR ALL TO authenticated
  USING (public.is_staff(auth.uid()) AND public.in_active_org(organisation_id))
  WITH CHECK (public.is_staff(auth.uid()) AND public.in_active_org(organisation_id));

DROP POLICY IF EXISTS "Staff manage migration_entity_map" ON public.migration_entity_map;
CREATE POLICY migration_entity_map_org_staff_all ON public.migration_entity_map FOR ALL TO authenticated
  USING (public.is_staff(auth.uid()) AND public.in_active_org(organisation_id))
  WITH CHECK (public.is_staff(auth.uid()) AND public.in_active_org(organisation_id));

-- =====================================================================
-- 7. HELPER GRANTS — signed-in callers only
-- =====================================================================
DO $$
DECLARE fn text;
BEGIN
  FOREACH fn IN ARRAY ARRAY[
    'job_in_active_org','quote_in_active_org','invoice_in_active_org','property_in_active_org',
    'communication_in_active_org','quote_instance_in_active_org','document_upload_in_active_org'
  ] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%I(uuid) FROM PUBLIC, anon', fn);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%I(uuid) TO authenticated, service_role', fn);
  END LOOP;
END $$;