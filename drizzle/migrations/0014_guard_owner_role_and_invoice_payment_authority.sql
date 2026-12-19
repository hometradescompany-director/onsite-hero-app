-- 1. Owner role may only be granted, changed or removed by an existing owner.
CREATE OR REPLACE FUNCTION public.guard_owner_role_assignment()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _touches_owner boolean := false;
BEGIN
  IF TG_OP IN ('INSERT', 'UPDATE') AND NEW.role = 'owner' THEN _touches_owner := true; END IF;
  IF TG_OP IN ('UPDATE', 'DELETE') AND OLD.role = 'owner' THEN _touches_owner := true; END IF;

  IF _touches_owner
     AND auth.uid() IS NOT NULL
     AND NOT EXISTS (
       SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'owner'
     )
  THEN
    RAISE EXCEPTION 'Only an existing owner can grant, change or remove the owner role'
      USING ERRCODE = '42501';
  END IF;

  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END
$$;

REVOKE EXECUTE ON FUNCTION public.guard_owner_role_assignment() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS guard_owner_role_assignment ON public.user_roles;
CREATE TRIGGER guard_owner_role_assignment
  BEFORE INSERT OR UPDATE OR DELETE ON public.user_roles
  FOR EACH ROW EXECUTE FUNCTION public.guard_owner_role_assignment();

-- 2. Recording payment state on an invoice requires invoice.record_payment.
CREATE OR REPLACE FUNCTION public.guard_invoice_payment_authority()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _records_payment boolean := false;
  _allowed boolean := false;
  _needs_approval boolean := false;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN NEW; -- trusted backend work (no end-user session)
  END IF;

  IF TG_OP = 'INSERT' THEN
    _records_payment :=
         NEW.status IN ('paid', 'deposit_paid')
      OR NEW.paid_at IS NOT NULL
      OR NEW.deposit_paid_at IS NOT NULL
      OR COALESCE(NEW.balance_due, 0) < COALESCE(NEW.total, 0);
  ELSE
    _records_payment :=
         (NEW.status IS DISTINCT FROM OLD.status AND NEW.status IN ('paid', 'deposit_paid'))
      OR (NEW.paid_at IS DISTINCT FROM OLD.paid_at AND NEW.paid_at IS NOT NULL)
      OR (NEW.deposit_paid_at IS DISTINCT FROM OLD.deposit_paid_at AND NEW.deposit_paid_at IS NOT NULL)
      OR (COALESCE(NEW.balance_due, 0) < COALESCE(OLD.balance_due, 0)
          AND COALESCE(NEW.total, 0) >= COALESCE(OLD.total, 0));
  END IF;

  IF NOT _records_payment THEN
    RETURN NEW;
  END IF;

  SELECT p.allowed, p.requires_approval INTO _allowed, _needs_approval
    FROM public.has_permission(auth.uid(), 'invoice.record_payment') p;

  IF NOT COALESCE(_allowed, false) OR COALESCE(_needs_approval, false) THEN
    RAISE EXCEPTION 'Recording a payment on an invoice requires the invoice.record_payment permission'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END
$$;

REVOKE EXECUTE ON FUNCTION public.guard_invoice_payment_authority() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS guard_invoice_payment_authority ON public.invoices;
CREATE TRIGGER guard_invoice_payment_authority
  BEFORE INSERT OR UPDATE ON public.invoices
  FOR EACH ROW EXECUTE FUNCTION public.guard_invoice_payment_authority();