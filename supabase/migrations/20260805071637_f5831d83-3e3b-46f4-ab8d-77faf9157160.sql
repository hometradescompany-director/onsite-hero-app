-- 1. OTP: server-side only. The plaintext code must never be reachable by a
--    portal visitor or a signed-in user; only trusted server code may issue it.
REVOKE EXECUTE ON FUNCTION public.portal_issue_otp(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.portal_issue_otp(uuid, text) TO service_role;

-- 2. Internal trigger functions must not be directly callable.
REVOKE EXECUTE ON FUNCTION public.emit_invoice_payment_event() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.emit_invoice_reminder_event() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.emit_invoice_payment_event() TO service_role;
GRANT EXECUTE ON FUNCTION public.emit_invoice_reminder_event() TO service_role;

-- 3. document_uploads: staff-only, signed-in only. No anon surface at all.
REVOKE ALL ON TABLE public.document_uploads FROM anon;
DROP POLICY IF EXISTS du_staff_all ON public.document_uploads;
CREATE POLICY du_staff_all ON public.document_uploads
  FOR ALL TO authenticated
  USING (public.is_staff(auth.uid()))
  WITH CHECK (public.is_staff(auth.uid()));
GRANT SELECT, INSERT, UPDATE, DELETE ON public.document_uploads TO authenticated;
GRANT ALL ON public.document_uploads TO service_role;

-- 4. quote_snapshots: read-only for clients; writes only via the SECURITY
--    DEFINER acceptance/decline flow running as the definer owner.
REVOKE ALL ON TABLE public.quote_snapshots FROM anon;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON TABLE public.quote_snapshots FROM authenticated;
GRANT SELECT ON public.quote_snapshots TO authenticated;
GRANT ALL ON public.quote_snapshots TO service_role;