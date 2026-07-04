
-- Recreate portal_customer_get as pure STABLE read (no INSERT)
CREATE OR REPLACE FUNCTION public.portal_customer_get(_token uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE v_c customers%ROWTYPE; v_result jsonb;
BEGIN
  SELECT * INTO v_c FROM public.customers WHERE public_token = _token AND archived_at IS NULL;
  IF v_c.id IS NULL THEN RETURN NULL; END IF;

  SELECT jsonb_build_object(
    'customer', jsonb_build_object(
      'id', v_c.id, 'name', v_c.name, 'address', v_c.address
    ),
    'properties', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', p.id, 'address_line1', p.address_line1,
        'suburb', p.suburb, 'state', p.state, 'postcode', p.postcode,
        'is_primary', cp.is_primary, 'role', cp.role
      ) ORDER BY cp.is_primary DESC NULLS LAST)
      FROM public.customer_properties cp
      JOIN public.properties p ON p.id = cp.property_id
      WHERE cp.customer_id = v_c.id AND cp.valid_to IS NULL
    ), '[]'::jsonb),
    'counts', jsonb_build_object(
      'jobs', (SELECT count(*) FROM public.jobs WHERE customer_id = v_c.id),
      'quotes', (SELECT count(*) FROM public.quotes WHERE customer_id = v_c.id AND status <> 'draft'),
      'invoices', (SELECT count(*) FROM public.invoices WHERE customer_id = v_c.id)
    )
  ) INTO v_result;

  RETURN v_result;
END $function$;

-- Separate VOLATILE function for analytics event
CREATE OR REPLACE FUNCTION public.portal_customer_record_view(_token uuid)
RETURNS void
LANGUAGE plpgsql
VOLATILE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE v_cid uuid;
BEGIN
  SELECT id INTO v_cid FROM public.customers WHERE public_token = _token AND archived_at IS NULL;
  IF v_cid IS NULL THEN RETURN; END IF;
  INSERT INTO public.system_events(name, pillar, cell_kind, cell_id, payload)
    VALUES ('customer.portal_viewed', 'steward', 'customer', v_cid::text, '{}'::jsonb);
END $function$;

GRANT EXECUTE ON FUNCTION public.portal_customer_record_view(uuid) TO anon, authenticated;
