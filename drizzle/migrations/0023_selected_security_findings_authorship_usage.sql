-- Selected security findings, 26 December 2026 (second set).

-- 1. Cloud usage ledger: recorded spend can only grow. Costs and bytes are never negative,
--    signed-in callers cannot rewrite or remove rows, and the time of a row is the database's.
ALTER TABLE public.cloud_usage_events
  ADD CONSTRAINT cloud_usage_events_cost_non_negative CHECK (estimated_cost_aud >= 0),
  ADD CONSTRAINT cloud_usage_events_bytes_non_negative CHECK (bytes_processed >= 0);

REVOKE UPDATE, DELETE, TRUNCATE ON public.cloud_usage_events FROM authenticated, anon;

DROP POLICY IF EXISTS "cloud_usage_events_admin_all" ON public.cloud_usage_events;
CREATE POLICY "cloud_usage_events_admin_read" ON public.cloud_usage_events
  FOR SELECT TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin'::public.app_role))
      OR (select public.has_role((select auth.uid()), 'owner'::public.app_role)));
-- Transitional: the published app still records usage as the signed-in admin. Removed once
-- the server-side writer is published.
CREATE POLICY "cloud_usage_events_admin_insert" ON public.cloud_usage_events
  FOR INSERT TO authenticated
  WITH CHECK ((select public.has_role((select auth.uid()), 'admin'::public.app_role))
      OR (select public.has_role((select auth.uid()), 'owner'::public.app_role)));

CREATE OR REPLACE FUNCTION public.pin_cloud_usage_occurred_at()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF coalesce(auth.role(), '') IN ('authenticated', 'anon') THEN
    NEW.occurred_at := now();
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS cloud_usage_events_pin_occurred_at ON public.cloud_usage_events;
CREATE TRIGGER cloud_usage_events_pin_occurred_at BEFORE INSERT ON public.cloud_usage_events
  FOR EACH ROW EXECUTE FUNCTION public.pin_cloud_usage_occurred_at();

-- 2. Attachments: the uploader is the signed-in writer and never changes.
CREATE OR REPLACE FUNCTION public.pin_entity_attachment_uploader()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF coalesce(auth.role(), '') IN ('authenticated', 'anon') THEN
    IF TG_OP = 'INSERT' THEN NEW.uploaded_by := auth.uid(); ELSE NEW.uploaded_by := OLD.uploaded_by; END IF;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS entity_attachments_pin_uploader ON public.entity_attachments;
CREATE TRIGGER entity_attachments_pin_uploader BEFORE INSERT OR UPDATE ON public.entity_attachments
  FOR EACH ROW EXECUTE FUNCTION public.pin_entity_attachment_uploader();

-- 3. Customer messages: the author is the signed-in writer and never changes.
CREATE OR REPLACE FUNCTION public.pin_communication_author()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF coalesce(auth.role(), '') IN ('authenticated', 'anon') THEN
    IF TG_OP = 'INSERT' THEN
      NEW.created_by := auth.uid();
      NEW.created_at := now();
    ELSE
      NEW.created_by := OLD.created_by;
      NEW.created_at := OLD.created_at;
    END IF;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS communications_pin_author ON public.communications;
CREATE TRIGGER communications_pin_author BEFORE INSERT OR UPDATE ON public.communications
  FOR EACH ROW EXECUTE FUNCTION public.pin_communication_author();

-- 4. Customer-property links: the window opens when the link is made and closes once,
--    at the time of closing. A link created already closed is closed now, never reopened.
CREATE OR REPLACE FUNCTION public.guard_customer_property_window()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF coalesce(auth.role(), '') NOT IN ('authenticated', 'anon') THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.created_at := now();
    NEW.valid_from := now();
    IF NEW.valid_to IS NOT NULL THEN NEW.valid_to := now(); END IF;
  ELSE
    NEW.created_at := OLD.created_at;
    NEW.valid_from := OLD.valid_from;
    IF OLD.valid_to IS NOT NULL THEN
      NEW.valid_to := OLD.valid_to;
    ELSIF NEW.valid_to IS NOT NULL THEN
      NEW.valid_to := now();
    END IF;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS customer_properties_guard_window ON public.customer_properties;
CREATE TRIGGER customer_properties_guard_window BEFORE INSERT OR UPDATE ON public.customer_properties
  FOR EACH ROW EXECUTE FUNCTION public.guard_customer_property_window();