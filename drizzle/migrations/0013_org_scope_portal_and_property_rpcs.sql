CREATE OR REPLACE FUNCTION public.portal_customer_rotate_token(_customer_id uuid, _actor uuid)
 RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE v_new uuid; v_org uuid; v_actor_org uuid;
BEGIN
  IF _actor IS NULL OR NOT public.is_staff(_actor) THEN RAISE EXCEPTION 'Forbidden'; END IF;
  SELECT organisation_id INTO v_org FROM public.customers WHERE id = _customer_id;
  v_actor_org := public.active_organisation_id(_actor);
  IF v_org IS NULL OR v_actor_org IS NULL OR v_org <> v_actor_org THEN RAISE EXCEPTION 'Forbidden'; END IF;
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
REVOKE ALL ON FUNCTION public.portal_customer_rotate_token(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.portal_customer_rotate_token(uuid, uuid) TO service_role;
REVOKE EXECUTE ON FUNCTION public.portal_customer_rotate_token(uuid) FROM PUBLIC, anon, authenticated, service_role;
COMMENT ON FUNCTION public.portal_customer_rotate_token(uuid) IS 'DEPRECATED: replaced by portal_customer_rotate_token(uuid, uuid) with organisation check';

CREATE OR REPLACE FUNCTION public.portal_publish_quote(_quote_id uuid, _actor uuid)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE v_first boolean; v_org uuid; v_actor_org uuid;
BEGIN
  IF _actor IS NULL OR NOT public.is_staff(_actor) THEN RAISE EXCEPTION 'Forbidden'; END IF;
  SELECT c.organisation_id INTO v_org FROM public.quotes q JOIN public.customers c ON c.id = q.customer_id WHERE q.id = _quote_id;
  v_actor_org := public.active_organisation_id(_actor);
  IF v_org IS NULL OR v_actor_org IS NULL OR v_org <> v_actor_org THEN RAISE EXCEPTION 'Forbidden'; END IF;
  SELECT sent_at IS NULL INTO v_first FROM public.quotes WHERE id = _quote_id;
  UPDATE public.quotes SET status='sent'::quote_status, sent_at = COALESCE(sent_at, now())
    WHERE id = _quote_id AND status IN ('draft','sent','viewed','changes_requested');
  IF v_first THEN
    INSERT INTO public.system_events(name, pillar, cell_kind, cell_id, payload)
      VALUES ('quote.portal_published', 'steward', 'quote', _quote_id::text, '{}'::jsonb);
  END IF;
  RETURN jsonb_build_object('ok', true);
END $function$;

CREATE OR REPLACE FUNCTION public.resolve_or_create_property_in_org(_org_id uuid, _address_line1 text, _suburb text DEFAULT NULL, _state text DEFAULT NULL, _postcode text DEFAULT NULL)
 RETURNS TABLE(property_id uuid, created boolean)
 LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE _hash text; _id uuid; _created boolean := false;
BEGIN
  IF _org_id IS NULL THEN RAISE EXCEPTION 'Organisation required'; END IF;
  IF _address_line1 IS NULL OR length(trim(_address_line1)) = 0 THEN RETURN; END IF;
  _hash := public.normalize_address(_address_line1 || coalesce(_suburb,'') || coalesce(_postcode,''));
  SELECT id INTO _id FROM public.properties WHERE organisation_id = _org_id AND address_hash = _hash LIMIT 1;
  IF _id IS NULL THEN
    INSERT INTO public.properties (address_line1, suburb, state, postcode, organisation_id)
    VALUES (_address_line1, _suburb, _state, _postcode, _org_id)
    ON CONFLICT (organisation_id, address_hash) DO UPDATE SET address_line1 = public.properties.address_line1
    RETURNING id, (xmax = 0) INTO _id, _created;
  END IF;
  property_id := _id; created := _created;
  RETURN NEXT;
END $function$;
REVOKE ALL ON FUNCTION public.resolve_or_create_property_in_org(uuid, text, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.resolve_or_create_property_in_org(uuid, text, text, text, text) TO service_role;
REVOKE EXECUTE ON FUNCTION public.resolve_or_create_property_ex(text, text, text, text) FROM PUBLIC, anon, authenticated, service_role;
COMMENT ON FUNCTION public.resolve_or_create_property_ex(text, text, text, text) IS 'DEPRECATED: replaced by resolve_or_create_property_in_org (organisation-scoped lookup)';