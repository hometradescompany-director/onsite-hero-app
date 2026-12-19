CREATE FUNCTION public.steward_feed_doorbell()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  recipient uuid;
BEGIN
  IF current_setting('app.sync', true) = 'on' THEN RETURN NULL; END IF;
  IF TG_OP = 'DELETE' THEN
    IF NOT EXISTS (SELECT 1 FROM old_rows) THEN RETURN NULL; END IF;
  ELSIF TG_OP = 'UPDATE' THEN
    IF NOT EXISTS (SELECT * FROM new_rows EXCEPT SELECT * FROM old_rows) THEN RETURN NULL; END IF;
  ELSE
    IF NOT EXISTS (SELECT 1 FROM new_rows) THEN RETURN NULL; END IF;
  END IF;
  FOR recipient IN
    SELECT DISTINCT user_id FROM public.user_roles WHERE role IN ('admin', 'tradie')
  LOOP
    PERFORM realtime.send('{}'::jsonb, 'refresh', 'steward-feed:' || recipient::text, true);
  END LOOP;
  RETURN NULL;
END;
$function$;
REVOKE ALL ON FUNCTION public.steward_feed_doorbell() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER steward_feed_insert_doorbell
AFTER INSERT ON public.system_events REFERENCING NEW TABLE AS new_rows
FOR EACH STATEMENT EXECUTE FUNCTION public.steward_feed_doorbell();
CREATE TRIGGER steward_feed_update_doorbell
AFTER UPDATE ON public.system_events REFERENCING NEW TABLE AS new_rows OLD TABLE AS old_rows
FOR EACH STATEMENT EXECUTE FUNCTION public.steward_feed_doorbell();
CREATE TRIGGER steward_feed_delete_doorbell
AFTER DELETE ON public.system_events REFERENCING OLD TABLE AS old_rows
FOR EACH STATEMENT EXECUTE FUNCTION public.steward_feed_doorbell();
CREATE POLICY steward_feed_private_notifications
ON realtime.messages FOR SELECT TO authenticated
USING (
  extension = 'broadcast'
  AND realtime.topic() = 'steward-feed:' || (SELECT auth.uid())::text
  AND public.is_staff((SELECT auth.uid()))
);
