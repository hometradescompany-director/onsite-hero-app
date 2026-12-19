CREATE OR REPLACE FUNCTION public.guard_customer_account_link()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor uuid := auth.uid();
BEGIN
  -- Trusted backend paths carry no signed-in caller.
  IF v_actor IS NULL THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NEW.user_id IS NULL THEN
      RETURN NEW;
    END IF;
  ELSIF NEW.user_id IS NOT DISTINCT FROM OLD.user_id THEN
    RETURN NEW;
  END IF;

  IF NEW.user_id = v_actor THEN
    RAISE EXCEPTION 'A customer record cannot be linked to your own account'
      USING ERRCODE = '42501';
  END IF;

  IF NOT (public.has_role(v_actor, 'admin'::public.app_role) IS TRUE
          OR public.has_role(v_actor, 'owner'::public.app_role) IS TRUE) THEN
    RAISE EXCEPTION 'Only an admin or owner can change the account linked to a customer'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.guard_customer_account_link() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS guard_customer_account_link ON public.customers;
CREATE TRIGGER guard_customer_account_link
BEFORE INSERT OR UPDATE ON public.customers
FOR EACH ROW EXECUTE FUNCTION public.guard_customer_account_link();