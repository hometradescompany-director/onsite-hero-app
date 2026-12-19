DROP FUNCTION IF EXISTS public.portal_customer_rotate_token(uuid);
--> statement-breakpoint
CREATE FUNCTION public.portal_customer_rotate_token(_customer_id uuid, _actor uuid)
 RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE v_new uuid;
BEGIN
  IF _actor IS NULL OR public.is_staff(_actor) IS NOT TRUE THEN RAISE EXCEPTION 'Forbidden'; END IF;
  PERFORM set_config('atlas.portal_token_rotation', 'on', true);
  v_new := gen_random_uuid();
  UPDATE public.customers SET public_token = v_new, updated_at = now() WHERE id = _customer_id;
  UPDATE public.quotes SET public_token = gen_random_uuid()
   WHERE customer_id = _customer_id AND public_token IS NOT NULL;
  PERFORM set_config('atlas.portal_token_rotation', '', true);
  INSERT INTO public.system_events(name, pillar, cell_kind, cell_id, actor_user_id, payload)
    VALUES ('customer.portal_token_rotated','steward','customer',_customer_id::text, _actor, '{}'::jsonb);
  RETURN v_new;
END $function$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.portal_customer_rotate_token(uuid, uuid) FROM PUBLIC, anon, authenticated;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.portal_customer_rotate_token(uuid, uuid) TO service_role;
