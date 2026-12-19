-- 1. Harden transfer_property_primary with atomic matching non-null organisation checks.
CREATE OR REPLACE FUNCTION public.transfer_property_primary(
  _property_id uuid,
  _customer_id uuid,
  _role text DEFAULT 'owner'::text
)
RETURNS TABLE(link_id uuid, owner_changed boolean, prior_owner_id uuid)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_prior uuid;
  v_link  uuid;
  v_changed boolean := false;
  v_prop_org uuid;
  v_cust_org uuid;
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_staff(auth.uid()) THEN
    RAISE EXCEPTION 'Forbidden: staff role required to transfer property ownership';
  END IF;

  IF _property_id IS NULL OR _customer_id IS NULL THEN
    RAISE EXCEPTION 'property_id and customer_id required';
  END IF;

  SELECT p.organisation_id
    INTO v_prop_org
    FROM public.properties p
   WHERE p.id = _property_id
   FOR SHARE;

  SELECT c.organisation_id
    INTO v_cust_org
    FROM public.customers c
   WHERE c.id = _customer_id
   FOR SHARE;

  IF v_prop_org IS NULL OR v_cust_org IS NULL OR v_prop_org <> v_cust_org THEN
    RAISE EXCEPTION 'Forbidden: property and customer must have matching non-null organisation_id';
  END IF;

  IF auth.uid() IS NOT NULL AND NOT public.in_active_org(v_prop_org) THEN
    RAISE EXCEPTION 'Forbidden: caller must be in the active organisation for this property and customer';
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
$function$;

REVOKE EXECUTE ON FUNCTION public.transfer_property_primary(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.transfer_property_primary(uuid, uuid, text) TO service_role;

-- 2. Service-role actor-checked atomic wrapper for server functions.
CREATE OR REPLACE FUNCTION public.transfer_property_primary_for_actor(
  _actor_user_id uuid,
  _property_id uuid,
  _customer_id uuid,
  _role text DEFAULT 'owner'::text
)
RETURNS TABLE(link_id uuid, owner_changed boolean, prior_owner_id uuid)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_prop_org uuid;
  v_cust_org uuid;
  v_active_org uuid;
BEGIN
  IF _actor_user_id IS NULL THEN
    RAISE EXCEPTION 'Forbidden: actor_user_id required';
  END IF;

  IF NOT public.is_staff(_actor_user_id) THEN
    RAISE EXCEPTION 'Forbidden: staff role required to transfer property ownership';
  END IF;

  IF _property_id IS NULL OR _customer_id IS NULL THEN
    RAISE EXCEPTION 'property_id and customer_id required';
  END IF;

  SELECT p.organisation_id
    INTO v_prop_org
    FROM public.properties p
   WHERE p.id = _property_id
   FOR SHARE;

  SELECT c.organisation_id
    INTO v_cust_org
    FROM public.customers c
   WHERE c.id = _customer_id
   FOR SHARE;

  IF v_prop_org IS NULL OR v_cust_org IS NULL OR v_prop_org <> v_cust_org THEN
    RAISE EXCEPTION 'Forbidden: property and customer must have matching non-null organisation_id';
  END IF;

  v_active_org := public.active_organisation_id(_actor_user_id);
  IF v_active_org IS NULL OR v_active_org <> v_prop_org THEN
    RAISE EXCEPTION 'Forbidden: caller must be in the active organisation for this property and customer';
  END IF;

  RETURN QUERY
    SELECT * FROM public.transfer_property_primary(_property_id, _customer_id, _role);
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.transfer_property_primary_for_actor(uuid, uuid, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.transfer_property_primary_for_actor(uuid, uuid, uuid, text) TO service_role;

COMMENT ON FUNCTION public.transfer_property_primary_for_actor(uuid, uuid, uuid, text)
  IS 'INTENT: Atomically verify staff role, matching non-null organisation_id, and caller active organisation before transferring primary property ownership. Callers: service_role only.';

-- 3. Additive device-owner field guard for canonical installs (does NOT create public.devices).
CREATE OR REPLACE FUNCTION public.guard_device_owner_heartbeat_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  -- Service role and admin/owner roles may update any column.
  IF auth.uid() IS NULL
     OR public.has_role(auth.uid(), 'admin')
     OR public.has_role(auth.uid(), 'owner') THEN
    RETURN NEW;
  END IF;

  -- Non-admin device owners may only update heartbeat fields (last_seen_at, last_seen_ip, updated_at).
  IF NEW.device_id IS DISTINCT FROM OLD.device_id
     OR NEW.name IS DISTINCT FROM OLD.name
     OR NEW.kind IS DISTINCT FROM OLD.kind
     OR NEW.status IS DISTINCT FROM OLD.status
     OR NEW.owner_user_id IS DISTINCT FROM OLD.owner_user_id
     OR NEW.linked_entity_kind IS DISTINCT FROM OLD.linked_entity_kind
     OR NEW.linked_entity_id IS DISTINCT FROM OLD.linked_entity_id
     OR NEW.public_key IS DISTINCT FROM OLD.public_key
     OR NEW.capabilities IS DISTINCT FROM OLD.capabilities
     OR NEW.metadata IS DISTINCT FROM OLD.metadata
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Forbidden: device owners may only update heartbeat fields (last_seen_at, last_seen_ip)';
  END IF;

  RETURN NEW;
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.guard_device_owner_heartbeat_update() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.guard_device_owner_heartbeat_update() TO service_role;

COMMENT ON FUNCTION public.guard_device_owner_heartbeat_update()
  IS 'Additive guard preventing non-admin device owners from self-trusting or altering privileged fields on public.devices. Attached automatically when public.devices exists; public.devices was absent in this DB at migration time.';

DO $$
BEGIN
  IF to_regclass('public.devices') IS NOT NULL THEN
    DROP TRIGGER IF EXISTS trg_devices_guard_owner_heartbeat ON public.devices;
    CREATE TRIGGER trg_devices_guard_owner_heartbeat
      BEFORE UPDATE ON public.devices
      FOR EACH ROW
      EXECUTE FUNCTION public.guard_device_owner_heartbeat_update();
  END IF;
END $$;