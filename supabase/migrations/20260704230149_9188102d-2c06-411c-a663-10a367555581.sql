-- Sprint B — Security hardening

-- D8: portal_otp_challenges has RLS enabled but no policy => locked to callers.
-- Access is exclusively through SECURITY DEFINER portal_* functions (portal_issue_otp,
-- portal_accept_quote). Lock all direct table access explicitly and document intent.
REVOKE ALL ON public.portal_otp_challenges FROM anon, authenticated;
GRANT ALL ON public.portal_otp_challenges TO service_role;
CREATE POLICY "Deny all direct access — use portal RPCs"
  ON public.portal_otp_challenges FOR ALL
  TO anon, authenticated
  USING (false) WITH CHECK (false);
COMMENT ON TABLE public.portal_otp_challenges IS
  'One-time codes for customer portal quote acceptance. Access only via SECURITY DEFINER portal_issue_otp / portal_accept_quote. Direct client access denied.';

-- D9: mutable search_path — confirmed already SET on every SECURITY DEFINER fn.
-- normalize_address is IMMUTABLE and not SECURITY DEFINER but harden anyway.
ALTER FUNCTION public.normalize_address(text) SET search_path = public;

-- D7: replace USING(true) write policies on the 4 property tables with staff-scoped policies.
-- Reads stay open to authenticated users; writes require is_staff().
DROP POLICY IF EXISTS "Authenticated can insert properties" ON public.properties;
DROP POLICY IF EXISTS "Authenticated can update properties" ON public.properties;
DROP POLICY IF EXISTS "Authenticated can delete properties" ON public.properties;
CREATE POLICY "Staff can insert properties" ON public.properties FOR INSERT TO authenticated WITH CHECK (public.is_staff(auth.uid()));
CREATE POLICY "Staff can update properties" ON public.properties FOR UPDATE TO authenticated USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));
CREATE POLICY "Staff can delete properties" ON public.properties FOR DELETE TO authenticated USING (public.is_staff(auth.uid()));

DROP POLICY IF EXISTS "Authenticated can insert customer_properties" ON public.customer_properties;
DROP POLICY IF EXISTS "Authenticated can update customer_properties" ON public.customer_properties;
DROP POLICY IF EXISTS "Authenticated can delete customer_properties" ON public.customer_properties;
CREATE POLICY "Staff can insert customer_properties" ON public.customer_properties FOR INSERT TO authenticated WITH CHECK (public.is_staff(auth.uid()));
CREATE POLICY "Staff can update customer_properties" ON public.customer_properties FOR UPDATE TO authenticated USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));
CREATE POLICY "Staff can delete customer_properties" ON public.customer_properties FOR DELETE TO authenticated USING (public.is_staff(auth.uid()));

DROP POLICY IF EXISTS "Authenticated can insert property_components" ON public.property_components;
DROP POLICY IF EXISTS "Authenticated can update property_components" ON public.property_components;
DROP POLICY IF EXISTS "Authenticated can delete property_components" ON public.property_components;
CREATE POLICY "Staff can insert property_components" ON public.property_components FOR INSERT TO authenticated WITH CHECK (public.is_staff(auth.uid()));
CREATE POLICY "Staff can update property_components" ON public.property_components FOR UPDATE TO authenticated USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));
CREATE POLICY "Staff can delete property_components" ON public.property_components FOR DELETE TO authenticated USING (public.is_staff(auth.uid()));

DROP POLICY IF EXISTS "Authenticated can insert property_assets" ON public.property_assets;
DROP POLICY IF EXISTS "Authenticated can update property_assets" ON public.property_assets;
DROP POLICY IF EXISTS "Authenticated can delete property_assets" ON public.property_assets;
CREATE POLICY "Staff can insert property_assets" ON public.property_assets FOR INSERT TO authenticated WITH CHECK (public.is_staff(auth.uid()));
CREATE POLICY "Staff can update property_assets" ON public.property_assets FOR UPDATE TO authenticated USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));
CREATE POLICY "Staff can delete property_assets" ON public.property_assets FOR DELETE TO authenticated USING (public.is_staff(auth.uid()));

-- D6: SECURITY DEFINER function audit. Actual count is 32, not 60 (audit was a ceiling).
-- Every SECURITY DEFINER fn already has SET search_path=public. Below we (a) revoke
-- EXECUTE from PUBLIC on every SECURITY DEFINER fn, (b) re-grant only where a caller
-- needs it, (c) tag each with a COMMENT documenting intent + who may call.

-- ---- Portal-facing (anon publishable client via SECURITY DEFINER RPC) ----
REVOKE EXECUTE ON FUNCTION public.portal_customer_get(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.portal_customer_get(uuid) TO anon, authenticated;
COMMENT ON FUNCTION public.portal_customer_get(uuid) IS 'INTENT: Customer portal home read via token. Callers: anon, authenticated (portal RPC boundary).';

REVOKE EXECUTE ON FUNCTION public.portal_customer_jobs(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.portal_customer_jobs(uuid) TO anon, authenticated;
COMMENT ON FUNCTION public.portal_customer_jobs(uuid) IS 'INTENT: Customer portal jobs list via token. Callers: anon, authenticated.';

REVOKE EXECUTE ON FUNCTION public.portal_customer_quotes(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.portal_customer_quotes(uuid) TO anon, authenticated;
COMMENT ON FUNCTION public.portal_customer_quotes(uuid) IS 'INTENT: Customer portal quotes list via token. Callers: anon, authenticated.';

REVOKE EXECUTE ON FUNCTION public.portal_customer_invoices(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.portal_customer_invoices(uuid) TO anon, authenticated;
COMMENT ON FUNCTION public.portal_customer_invoices(uuid) IS 'INTENT: Customer portal invoices list via token. Callers: anon, authenticated.';

REVOKE EXECUTE ON FUNCTION public.portal_customer_photos(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.portal_customer_photos(uuid) TO anon, authenticated;
COMMENT ON FUNCTION public.portal_customer_photos(uuid) IS 'INTENT: Customer portal photos list via token. Callers: anon, authenticated.';

REVOKE EXECUTE ON FUNCTION public.portal_customer_documents(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.portal_customer_documents(uuid) TO anon, authenticated;
COMMENT ON FUNCTION public.portal_customer_documents(uuid) IS 'INTENT: Customer portal documents list via token. Callers: anon, authenticated.';

REVOKE EXECUTE ON FUNCTION public.portal_customer_record_view(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.portal_customer_record_view(uuid) TO anon, authenticated;
COMMENT ON FUNCTION public.portal_customer_record_view(uuid) IS 'INTENT: Fire-and-forget portal view analytics. Callers: anon, authenticated.';

REVOKE EXECUTE ON FUNCTION public.portal_get_quote(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.portal_get_quote(uuid) TO anon, authenticated;
COMMENT ON FUNCTION public.portal_get_quote(uuid) IS 'INTENT: Live quote portal read via public_token. Callers: anon, authenticated.';

REVOKE EXECUTE ON FUNCTION public.portal_issue_otp(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.portal_issue_otp(uuid, text) TO anon, authenticated;
COMMENT ON FUNCTION public.portal_issue_otp(uuid, text) IS 'INTENT: Issue OTP for quote acceptance. Callers: anon, authenticated (server fn dispatches email).';

REVOKE EXECUTE ON FUNCTION public.portal_accept_quote(uuid, text, text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.portal_accept_quote(uuid, text, text, text, text, text) TO anon, authenticated;
COMMENT ON FUNCTION public.portal_accept_quote(uuid, text, text, text, text, text) IS 'INTENT: Customer accepts quote with OTP. Callers: anon, authenticated.';

REVOKE EXECUTE ON FUNCTION public.portal_decline_quote(uuid, text, text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.portal_decline_quote(uuid, text, text, text, text, text) TO anon, authenticated;
COMMENT ON FUNCTION public.portal_decline_quote(uuid, text, text, text, text, text) IS 'INTENT: Customer declines quote. Callers: anon, authenticated.';

REVOKE EXECUTE ON FUNCTION public.portal_request_changes(uuid, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.portal_request_changes(uuid, text, text, text) TO anon, authenticated;
COMMENT ON FUNCTION public.portal_request_changes(uuid, text, text, text) IS 'INTENT: Customer requests quote changes. Callers: anon, authenticated.';

REVOKE EXECUTE ON FUNCTION public.portal_update_selection(uuid, uuid, uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.portal_update_selection(uuid, uuid, uuid, uuid) TO anon, authenticated;
COMMENT ON FUNCTION public.portal_update_selection(uuid, uuid, uuid, uuid) IS 'INTENT: Customer selects a module option on live quote. Callers: anon, authenticated.';

-- ---- Staff-only (authenticated + is_staff/has_role check inside fn) ----
REVOKE EXECUTE ON FUNCTION public.portal_customer_rotate_token(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.portal_customer_rotate_token(uuid) TO authenticated;
COMMENT ON FUNCTION public.portal_customer_rotate_token(uuid) IS 'INTENT: Staff rotates a customer portal token. Callers: authenticated (is_staff enforced inside).';

REVOKE EXECUTE ON FUNCTION public.portal_publish_quote(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.portal_publish_quote(uuid, uuid) TO authenticated;
COMMENT ON FUNCTION public.portal_publish_quote(uuid, uuid) IS 'INTENT: Staff publishes a quote to the customer portal. Callers: authenticated (is_staff enforced inside).';

REVOKE EXECUTE ON FUNCTION public.merge_customers(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.merge_customers(uuid, uuid) TO authenticated;
COMMENT ON FUNCTION public.merge_customers(uuid, uuid) IS 'INTENT: Admin merges duplicate customer into canonical. Callers: authenticated (is_staff enforced inside; admin gate in server fn).';

REVOKE EXECUTE ON FUNCTION public.transfer_property_primary(uuid, uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.transfer_property_primary(uuid, uuid, text) TO authenticated;
COMMENT ON FUNCTION public.transfer_property_primary(uuid, uuid, text) IS 'INTENT: Staff transfers primary ownership of a property. Callers: authenticated.';

REVOKE EXECUTE ON FUNCTION public.resolve_or_create_property(text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.resolve_or_create_property(text, text, text, text) TO authenticated;
COMMENT ON FUNCTION public.resolve_or_create_property(text, text, text, text) IS 'INTENT: Staff resolves an address to a property row (dedup). Callers: authenticated.';

REVOKE EXECUTE ON FUNCTION public.resolve_or_create_property_ex(text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.resolve_or_create_property_ex(text, text, text, text) TO authenticated;
COMMENT ON FUNCTION public.resolve_or_create_property_ex(text, text, text, text) IS 'INTENT: Staff resolves an address to a property row and reports create. Callers: authenticated.';

-- ---- Role/permission helpers (safe for any signed-in caller; policies use these) ----
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, app_role) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, app_role) TO authenticated, service_role;
COMMENT ON FUNCTION public.has_role(uuid, app_role) IS 'INTENT: Role check used by RLS policies and app code. Callers: authenticated, service_role.';

REVOKE EXECUTE ON FUNCTION public.is_staff(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_staff(uuid) TO authenticated, service_role;
COMMENT ON FUNCTION public.is_staff(uuid) IS 'INTENT: Staff (admin/tradie) check used by RLS. Callers: authenticated, service_role.';

REVOKE EXECUTE ON FUNCTION public.has_permission(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_permission(uuid, text) TO authenticated, service_role;
COMMENT ON FUNCTION public.has_permission(uuid, text) IS 'INTENT: Permission-key resolver for staff UI actions. Callers: authenticated, service_role.';

-- ---- Trigger-only functions (never called by clients) ----
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC;
COMMENT ON FUNCTION public.handle_new_user() IS 'INTENT: Trigger on auth.users insert — seeds profile + default role. Callers: internal trigger only.';

REVOKE EXECUTE ON FUNCTION public.emit_attribute_event() FROM PUBLIC;
COMMENT ON FUNCTION public.emit_attribute_event() IS 'INTENT: Trigger — emits attribute.* system_event. Callers: internal trigger only.';

REVOKE EXECUTE ON FUNCTION public.emit_cost_event() FROM PUBLIC;
COMMENT ON FUNCTION public.emit_cost_event() IS 'INTENT: Trigger — emits cost.recorded system_event. Callers: internal trigger only.';

REVOKE EXECUTE ON FUNCTION public.emit_entity_note_event() FROM PUBLIC;
COMMENT ON FUNCTION public.emit_entity_note_event() IS 'INTENT: Trigger — emits note.* system_event. Callers: internal trigger only.';

REVOKE EXECUTE ON FUNCTION public.emit_entity_attachment_event() FROM PUBLIC;
COMMENT ON FUNCTION public.emit_entity_attachment_event() IS 'INTENT: Trigger — emits attachment.* system_event. Callers: internal trigger only.';

REVOKE EXECUTE ON FUNCTION public.emit_library_event() FROM PUBLIC;
COMMENT ON FUNCTION public.emit_library_event() IS 'INTENT: Trigger — emits <kind>.created/updated/archived events for library tables. Callers: internal trigger only.';

REVOKE EXECUTE ON FUNCTION public.emit_migration_map_event() FROM PUBLIC;
COMMENT ON FUNCTION public.emit_migration_map_event() IS 'INTENT: Trigger — emits migration.record_mapped. Callers: internal trigger only.';

REVOKE EXECUTE ON FUNCTION public.emit_relationship_event() FROM PUBLIC;
COMMENT ON FUNCTION public.emit_relationship_event() IS 'INTENT: Trigger — emits relationship.linked/unlinked/updated. Callers: internal trigger only.';

REVOKE EXECUTE ON FUNCTION public.snapshot_cost_change() FROM PUBLIC;
COMMENT ON FUNCTION public.snapshot_cost_change() IS 'INTENT: Trigger — snapshots price changes into cost_history. Callers: internal trigger only.';

REVOKE EXECUTE ON FUNCTION public.enforce_quote_lock() FROM PUBLIC;
COMMENT ON FUNCTION public.enforce_quote_lock() IS 'INTENT: Trigger — blocks edits to quote modules when quote is locked. Callers: internal trigger only.';

REVOKE EXECUTE ON FUNCTION public.set_updated_at() FROM PUBLIC;
COMMENT ON FUNCTION public.set_updated_at() IS 'INTENT: Trigger — maintains updated_at. Callers: internal trigger only.';