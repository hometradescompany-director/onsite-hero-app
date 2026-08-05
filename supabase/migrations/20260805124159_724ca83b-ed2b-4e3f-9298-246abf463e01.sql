-- 1. Remove residual anon grants (defense in depth; RLS already staff-only)
REVOKE ALL ON public.material_catalog FROM anon;
REVOKE ALL ON public.system_events FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.material_catalog TO authenticated;
GRANT ALL ON public.material_catalog TO service_role;
GRANT SELECT ON public.system_events TO authenticated;
GRANT ALL ON public.system_events TO service_role;

-- 2. Role helpers: only answer about yourself unless admin/owner
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE
    WHEN auth.uid() IS NULL
      OR _user_id = auth.uid()
      OR EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role IN ('admin','owner'))
    THEN EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
    ELSE NULL::boolean
  END
$$;

CREATE OR REPLACE FUNCTION public.is_staff(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE
    WHEN auth.uid() IS NULL
      OR _user_id = auth.uid()
      OR EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role IN ('admin','owner'))
    THEN EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role IN ('admin','tradie'))
    ELSE NULL::boolean
  END
$$;

CREATE OR REPLACE FUNCTION public.has_permission(_user_id uuid, _permission_key text)
RETURNS TABLE(allowed boolean, requires_approval boolean, reason text)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE _perm record;
BEGIN
  IF auth.uid() IS NOT NULL
     AND _user_id <> auth.uid()
     AND NOT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role IN ('admin','owner'))
  THEN
    RETURN QUERY SELECT false, false, 'Forbidden: may only check your own permissions'; RETURN;
  END IF;

  SELECT p.id, p.requires_approval, p.is_active INTO _perm
    FROM public.permissions p WHERE p.key = _permission_key;
  IF _perm IS NULL THEN
    RETURN QUERY SELECT false, false, 'Unknown permission: '||_permission_key; RETURN;
  END IF;
  IF NOT _perm.is_active THEN
    RETURN QUERY SELECT false, false, 'Permission disabled'; RETURN;
  END IF;
  IF EXISTS (SELECT 1 FROM public.user_roles WHERE user_id=_user_id AND role='owner') THEN
    RETURN QUERY SELECT true, false, 'owner override'; RETURN;
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.user_roles ur
    JOIN public.role_permissions rp ON rp.role = ur.role
    WHERE ur.user_id = _user_id AND rp.permission_id = _perm.id
  ) THEN
    RETURN QUERY
      SELECT true,
             COALESCE(bool_or(COALESCE(rp.requires_approval, _perm.requires_approval)), _perm.requires_approval),
             'granted via role'
      FROM public.user_roles ur
      JOIN public.role_permissions rp ON rp.role = ur.role
      WHERE ur.user_id = _user_id AND rp.permission_id = _perm.id;
    RETURN;
  END IF;
  RETURN QUERY SELECT false, false, 'No role grants '||_permission_key;
END
$$;

-- 3. Property mutators: staff-only for any signed-in caller
CREATE OR REPLACE FUNCTION public.resolve_or_create_property_ex(_address_line1 text, _suburb text DEFAULT NULL, _state text DEFAULT NULL, _postcode text DEFAULT NULL)
RETURNS TABLE(property_id uuid, created boolean)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _hash TEXT;
  _id UUID;
  _created BOOLEAN := false;
BEGIN
  IF auth.uid() IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role IN ('admin','tradie','owner','office','estimator')
  ) THEN
    RAISE EXCEPTION 'Forbidden: staff role required to resolve or create properties';
  END IF;

  IF _address_line1 IS NULL OR length(trim(_address_line1)) = 0 THEN
    RETURN;
  END IF;
  _hash := public.normalize_address(_address_line1 || coalesce(_suburb,'') || coalesce(_postcode,''));
  SELECT id INTO _id FROM public.properties WHERE address_hash = _hash LIMIT 1;
  IF _id IS NULL THEN
    INSERT INTO public.properties (address_line1, suburb, state, postcode)
    VALUES (_address_line1, _suburb, _state, _postcode)
    ON CONFLICT (address_hash) DO UPDATE
      SET address_line1 = public.properties.address_line1
    RETURNING id, (xmax = 0) INTO _id, _created;
  END IF;
  property_id := _id;
  created := _created;
  RETURN NEXT;
END;
$$;

CREATE OR REPLACE FUNCTION public.transfer_property_primary(_property_id uuid, _customer_id uuid, _role text DEFAULT 'owner')
RETURNS TABLE(link_id uuid, owner_changed boolean, prior_owner_id uuid)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_prior uuid;
  v_link  uuid;
  v_changed boolean := false;
BEGIN
  IF auth.uid() IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role IN ('admin','tradie','owner','office')
  ) THEN
    RAISE EXCEPTION 'Forbidden: staff role required to transfer property ownership';
  END IF;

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

REVOKE ALL ON FUNCTION public.resolve_or_create_property_ex(text,text,text,text) FROM anon;
REVOKE ALL ON FUNCTION public.transfer_property_primary(uuid,uuid,text) FROM anon;
REVOKE ALL ON FUNCTION public.has_role(uuid, app_role) FROM anon;
REVOKE ALL ON FUNCTION public.is_staff(uuid) FROM anon;
REVOKE ALL ON FUNCTION public.has_permission(uuid, text) FROM anon;