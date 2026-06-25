-- Event Spine v2

ALTER TABLE public.system_events
  ADD COLUMN IF NOT EXISTS dedup_key text;

CREATE UNIQUE INDEX IF NOT EXISTS system_events_dedup_key_uniq
  ON public.system_events (dedup_key)
  WHERE dedup_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS system_events_name_occurred_idx
  ON public.system_events (name, occurred_at DESC);

CREATE INDEX IF NOT EXISTS system_events_pillar_occurred_idx
  ON public.system_events (pillar, occurred_at DESC);

CREATE OR REPLACE FUNCTION public.transfer_property_primary(
  _property_id uuid,
  _customer_id uuid,
  _role text DEFAULT 'owner'
)
RETURNS TABLE (link_id uuid, owner_changed boolean, prior_owner_id uuid)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_prior uuid;
  v_link  uuid;
  v_changed boolean := false;
BEGIN
  IF _property_id IS NULL OR _customer_id IS NULL THEN
    RAISE EXCEPTION 'property_id and customer_id required';
  END IF;

  SELECT cp.customer_id
    INTO v_prior
    FROM public.customer_properties cp
   WHERE cp.property_id = _property_id
     AND cp.is_primary  = true
     AND cp.role        = 'owner'
     AND cp.valid_to    IS NULL
     AND cp.customer_id <> _customer_id
   ORDER BY cp.valid_from DESC NULLS LAST
   LIMIT 1;

  IF v_prior IS NOT NULL THEN
    UPDATE public.customer_properties
       SET is_primary = false,
           valid_to   = now()
     WHERE property_id = _property_id
       AND is_primary  = true
       AND role        = 'owner'
       AND valid_to    IS NULL
       AND customer_id <> _customer_id;
    v_changed := true;
  END IF;

  INSERT INTO public.customer_properties
    (customer_id, property_id, role, is_primary, valid_from)
  VALUES
    (_customer_id, _property_id, _role, true, now())
  ON CONFLICT (customer_id, property_id, role) WHERE (valid_to IS NULL)
  DO UPDATE SET is_primary = true, updated_at = now()
  RETURNING id INTO v_link;

  RETURN QUERY SELECT v_link, v_changed, v_prior;
END;
$$;

REVOKE ALL ON FUNCTION public.transfer_property_primary(uuid,uuid,text) FROM public;
GRANT EXECUTE ON FUNCTION public.transfer_property_primary(uuid,uuid,text) TO authenticated, service_role;