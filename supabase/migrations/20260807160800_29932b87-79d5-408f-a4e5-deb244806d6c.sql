-- 1. Staff-only reads on internal templates
DROP POLICY IF EXISTS "mt_read" ON public.message_templates;
CREATE POLICY "mt_read" ON public.message_templates
  FOR SELECT TO authenticated
  USING (public.is_staff(auth.uid()));

DROP POLICY IF EXISTS "pricing_read" ON public.pricing_templates;
CREATE POLICY "pricing_read" ON public.pricing_templates
  FOR SELECT TO authenticated
  USING (public.is_staff(auth.uid()));

-- 2. Customer quote updates: ownership on both sides + column restriction
DROP POLICY IF EXISTS "quotes_customer_accept" ON public.quotes;
CREATE POLICY "quotes_customer_accept" ON public.quotes
  FOR UPDATE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.customers c
    WHERE c.id = quotes.customer_id AND c.user_id = auth.uid()
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.customers c
    WHERE c.id = quotes.customer_id AND c.user_id = auth.uid()
  ));

CREATE OR REPLACE FUNCTION public.enforce_customer_quote_column_scope()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Staff and service-role callers are unrestricted.
  IF auth.uid() IS NULL OR public.is_staff(auth.uid()) THEN
    RETURN NEW;
  END IF;

  -- A customer may only move a quote's decision state. Everything else must
  -- stay byte-identical to the stored row.
  IF (to_jsonb(NEW) - 'status' - 'accepted_at' - 'updated_at')
     IS DISTINCT FROM
     (to_jsonb(OLD) - 'status' - 'accepted_at' - 'updated_at') THEN
    RAISE EXCEPTION 'Forbidden: customers may only accept or decline a quote';
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status
     AND NEW.status NOT IN ('accepted', 'declined', 'changes_requested') THEN
    RAISE EXCEPTION 'Forbidden: unsupported quote status transition';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.enforce_customer_quote_column_scope() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS quotes_customer_column_scope ON public.quotes;
CREATE TRIGGER quotes_customer_column_scope
  BEFORE UPDATE ON public.quotes
  FOR EACH ROW EXECUTE FUNCTION public.enforce_customer_quote_column_scope();

-- 3. Privileged SECURITY DEFINER functions: no direct Data API access
REVOKE EXECUTE ON FUNCTION public.merge_customers(uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.portal_customer_rotate_token(uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.portal_publish_quote(uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.portal_pending_otp(uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.resolve_or_create_property(text, text, text, text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.resolve_or_create_property_ex(text, text, text, text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.transfer_property_primary(uuid, uuid, text) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.merge_customers(uuid, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.portal_customer_rotate_token(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.portal_publish_quote(uuid, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.portal_pending_otp(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.resolve_or_create_property(text, text, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.resolve_or_create_property_ex(text, text, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.transfer_property_primary(uuid, uuid, text) TO service_role;