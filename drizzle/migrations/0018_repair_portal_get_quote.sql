-- portal_get_quote referenced quote_modules.description (the column is
-- `summary`) and was declared STABLE while recording the view with UPDATE and
-- INSERT. Both made every customer quote link fail. Body otherwise unchanged.
CREATE OR REPLACE FUNCTION public.portal_get_quote(_token uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 VOLATILE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_quote quotes%ROWTYPE; v_result jsonb;
BEGIN
  SELECT * INTO v_quote FROM public.quotes WHERE public_token = _token;
  IF v_quote.id IS NULL OR v_quote.status = 'draft' THEN RETURN NULL; END IF;

  SELECT jsonb_build_object(
    'quote', jsonb_build_object(
      'id', v_quote.id, 'number', v_quote.number, 'title', v_quote.title,
      'status', v_quote.status, 'subtotal', v_quote.subtotal,
      'tax', v_quote.tax, 'total', v_quote.total, 'gst_rate', v_quote.gst_rate,
      'deposit_pct', v_quote.deposit_pct, 'deposit_amount', v_quote.deposit_amount,
      'whats_included', v_quote.whats_included, 'conditions', v_quote.conditions,
      'warranty', v_quote.warranty, 'valid_until', v_quote.valid_until,
      'sent_at', v_quote.sent_at, 'accepted_at', v_quote.accepted_at,
      'declined_at', v_quote.declined_at
    ),
    'customer', (SELECT jsonb_build_object('name', c.name, 'address', c.address)
                 FROM public.customers c WHERE c.id = v_quote.customer_id),
    'property', (SELECT jsonb_build_object('address_line1', p.address_line1,
                          'suburb', p.suburb, 'state', p.state, 'postcode', p.postcode)
                 FROM public.properties p WHERE p.id = v_quote.property_id),
    'instances', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', qmi.id, 'quote_module_id', qmi.quote_module_id,
        'label', qmi.label, 'quantity', qmi.quantity, 'notes', qmi.notes,
        'position', qmi.position,
        'cached_total', qmi.cached_total, 'cached_hours', qmi.cached_hours,
        'module', (SELECT jsonb_build_object('name', qm.name, 'category', qm.category,
                           'description', qm.summary)
                   FROM public.quote_modules qm WHERE qm.id = qmi.quote_module_id),
        'groups', COALESCE((
          SELECT jsonb_agg(jsonb_build_object(
            'id', mog.id, 'name', mog.name, 'kind', mog.kind,
            'is_required', mog.is_required, 'position', mog.position,
            'options', COALESCE((
              SELECT jsonb_agg(jsonb_build_object(
                'id', mo.id, 'label', mo.label, 'description', mo.description,
                'price_delta', mo.price_delta, 'hours_delta', mo.hours_delta,
                'is_default', mo.is_default, 'position', mo.position,
                'customer_selectable', mo.customer_selectable
              ) ORDER BY mo.position)
              FROM public.module_options mo
              WHERE mo.option_group_id = mog.id
                AND mo.is_active = true AND mo.customer_visible = true
            ), '[]'::jsonb)
          ) ORDER BY mog.position)
          FROM public.module_option_groups mog
          WHERE mog.quote_module_id = qmi.quote_module_id
            AND mog.parent_option_id IS NULL
        ), '[]'::jsonb),
        'selections', COALESCE((
          SELECT jsonb_agg(jsonb_build_object(
            'option_group_id', s.option_group_id, 'option_id', s.option_id,
            'quantity', s.quantity, 'custom_value', s.custom_value))
          FROM public.quote_module_option_selections s
          WHERE s.instance_id = qmi.id
        ), '[]'::jsonb)
      ) ORDER BY qmi.position)
      FROM public.quote_module_instances qmi
      WHERE qmi.quote_id = v_quote.id
    ), '[]'::jsonb)
  ) INTO v_result;

  -- Record view
  IF v_quote.first_viewed_at IS NULL THEN
    UPDATE public.quotes SET first_viewed_at = now(), last_viewed_at = now(),
      status = CASE WHEN status = 'sent' THEN 'viewed'::quote_status ELSE status END
      WHERE id = v_quote.id;
    INSERT INTO public.system_events(name, pillar, cell_kind, cell_id, payload)
      VALUES ('quote.portal_viewed', 'steward', 'quote', v_quote.id::text,
              jsonb_build_object('first_view', true));
  ELSE
    UPDATE public.quotes SET last_viewed_at = now() WHERE id = v_quote.id;
  END IF;

  RETURN v_result;
END $function$;

REVOKE ALL ON FUNCTION public.portal_get_quote(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.portal_get_quote(uuid) TO service_role;