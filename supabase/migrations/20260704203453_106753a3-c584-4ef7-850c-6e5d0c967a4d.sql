
-- 1. Add public_token to customers
ALTER TABLE public.customers
  ADD COLUMN IF NOT EXISTS public_token uuid NOT NULL DEFAULT gen_random_uuid();
CREATE UNIQUE INDEX IF NOT EXISTS customers_public_token_key ON public.customers(public_token);

-- 2. Portal RPCs (all SECURITY DEFINER, resolve customer by token)

-- Home / customer summary
CREATE OR REPLACE FUNCTION public.portal_customer_get(_token uuid)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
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

  INSERT INTO public.system_events(name, pillar, cell_kind, cell_id, payload)
    VALUES ('customer.portal_viewed', 'steward', 'customer', v_c.id::text, '{}'::jsonb);

  RETURN v_result;
END $$;

-- Jobs
CREATE OR REPLACE FUNCTION public.portal_customer_jobs(_token uuid)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE v_cid uuid;
BEGIN
  SELECT id INTO v_cid FROM public.customers WHERE public_token=_token AND archived_at IS NULL;
  IF v_cid IS NULL THEN RETURN NULL; END IF;
  RETURN COALESCE((
    SELECT jsonb_agg(jsonb_build_object(
      'id', j.id, 'title', j.title, 'category', j.category,
      'description', j.description, 'status', j.status,
      'portal_stage', j.portal_stage, 'scheduled_at', j.scheduled_at,
      'completed_at', j.completed_at, 'address', j.address,
      'created_at', j.created_at
    ) ORDER BY j.created_at DESC)
    FROM public.jobs j WHERE j.customer_id = v_cid
  ), '[]'::jsonb);
END $$;

-- Quotes (list)
CREATE OR REPLACE FUNCTION public.portal_customer_quotes(_token uuid)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE v_cid uuid;
BEGIN
  SELECT id INTO v_cid FROM public.customers WHERE public_token=_token AND archived_at IS NULL;
  IF v_cid IS NULL THEN RETURN NULL; END IF;
  RETURN COALESCE((
    SELECT jsonb_agg(jsonb_build_object(
      'id', q.id, 'number', q.number, 'title', q.title,
      'status', q.status, 'total', q.total, 'valid_until', q.valid_until,
      'sent_at', q.sent_at, 'accepted_at', q.accepted_at,
      'declined_at', q.declined_at, 'public_token', q.public_token,
      'created_at', q.created_at
    ) ORDER BY q.created_at DESC)
    FROM public.quotes q
    WHERE q.customer_id = v_cid AND q.status <> 'draft'
  ), '[]'::jsonb);
END $$;

-- Invoices
CREATE OR REPLACE FUNCTION public.portal_customer_invoices(_token uuid)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE v_cid uuid;
BEGIN
  SELECT id INTO v_cid FROM public.customers WHERE public_token=_token AND archived_at IS NULL;
  IF v_cid IS NULL THEN RETURN NULL; END IF;
  RETURN COALESCE((
    SELECT jsonb_agg(jsonb_build_object(
      'id', i.id, 'number', i.number, 'status', i.status,
      'subtotal', i.subtotal, 'tax', i.tax, 'total', i.total,
      'deposit_amount', i.deposit_amount, 'deposit_paid_at', i.deposit_paid_at,
      'balance_due', i.balance_due, 'due_date', i.due_date,
      'paid_at', i.paid_at, 'created_at', i.created_at
    ) ORDER BY i.created_at DESC)
    FROM public.invoices i WHERE i.customer_id = v_cid
  ), '[]'::jsonb);
END $$;

-- Photos (via jobs)
CREATE OR REPLACE FUNCTION public.portal_customer_photos(_token uuid)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE v_cid uuid;
BEGIN
  SELECT id INTO v_cid FROM public.customers WHERE public_token=_token AND archived_at IS NULL;
  IF v_cid IS NULL THEN RETURN NULL; END IF;
  RETURN COALESCE((
    SELECT jsonb_agg(jsonb_build_object(
      'id', p.id, 'job_id', p.job_id, 'kind', p.kind,
      'storage_path', p.storage_path, 'caption', p.caption,
      'created_at', p.created_at,
      'job_title', j.title
    ) ORDER BY p.created_at DESC)
    FROM public.job_photos p
    JOIN public.jobs j ON j.id = p.job_id
    WHERE j.customer_id = v_cid
  ), '[]'::jsonb);
END $$;

-- Documents (job_documents scoped to customer; safe fields only)
CREATE OR REPLACE FUNCTION public.portal_customer_documents(_token uuid)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE v_cid uuid;
BEGIN
  SELECT id INTO v_cid FROM public.customers WHERE public_token=_token AND archived_at IS NULL;
  IF v_cid IS NULL THEN RETURN NULL; END IF;
  RETURN COALESCE((
    SELECT jsonb_agg(jsonb_build_object(
      'id', d.id, 'name', d.name, 'doc_type', d.doc_type,
      'storage_path', d.storage_path, 'created_at', d.created_at,
      'job_id', d.job_id
    ) ORDER BY d.created_at DESC)
    FROM public.job_documents d WHERE d.customer_id = v_cid
  ), '[]'::jsonb);
END $$;

-- Staff-only: rotate a customer's portal token
CREATE OR REPLACE FUNCTION public.portal_customer_rotate_token(_customer_id uuid)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_new uuid; v_actor uuid := auth.uid();
BEGIN
  IF NOT public.is_staff(v_actor) THEN RAISE EXCEPTION 'Forbidden'; END IF;
  v_new := gen_random_uuid();
  UPDATE public.customers SET public_token = v_new, updated_at = now() WHERE id = _customer_id;
  INSERT INTO public.system_events(name, pillar, cell_kind, cell_id, actor_user_id, payload)
    VALUES ('customer.portal_token_rotated','steward','customer',_customer_id::text, v_actor, '{}'::jsonb);
  RETURN v_new;
END $$;

-- Grants (anon needs the read RPCs; rotate is authenticated staff only)
GRANT EXECUTE ON FUNCTION public.portal_customer_get(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.portal_customer_jobs(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.portal_customer_quotes(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.portal_customer_invoices(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.portal_customer_photos(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.portal_customer_documents(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.portal_customer_rotate_token(uuid) TO authenticated;
