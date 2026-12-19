-- 1. The organisation resolver is an internal helper: only SECURITY DEFINER
--    routines and trusted backend work call it. Refuse to proceed if a policy
--    depends on it, because a policy runs as the querying role.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE coalesce(qual, '') ILIKE '%entity_organisation_id%'
       OR coalesce(with_check, '') ILIKE '%entity_organisation_id%'
  ) THEN
    RAISE EXCEPTION 'A policy calls entity_organisation_id; it cannot be removed from the signed-in surface';
  END IF;
END $$;

REVOKE ALL ON FUNCTION public.entity_organisation_id(text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.entity_organisation_id(text, uuid) TO service_role;

-- 2. Invoice guard: a lowered total is a discount and needs discount authority;
--    a balance that falls further than the total fell is a payment.
CREATE OR REPLACE FUNCTION public.guard_invoice_payment_authority()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _records_payment boolean := false;
  _allowed boolean := false;
  _needs_approval boolean := false;
  _total_drop numeric := 0;
  _balance_drop numeric := 0;
  _may_discount boolean := false;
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
    _total_drop := GREATEST(COALESCE(OLD.total, 0) - COALESCE(NEW.total, 0), 0);
    _balance_drop := GREATEST(COALESCE(OLD.balance_due, 0) - COALESCE(NEW.balance_due, 0), 0);

    IF _total_drop > 0 THEN
      -- Holding the discount-approval permission is the authority itself, so
      -- only "allowed" is read here.
      SELECT p.allowed INTO _may_discount
        FROM public.has_permission(auth.uid(), 'quote.approve_discount') p;
      IF NOT COALESCE(_may_discount, false) THEN
        RAISE EXCEPTION 'Lowering an invoice total requires discount approval authority'
          USING ERRCODE = '42501';
      END IF;
    END IF;

    _records_payment :=
         (NEW.status IS DISTINCT FROM OLD.status AND NEW.status IN ('paid', 'deposit_paid'))
      OR (NEW.paid_at IS DISTINCT FROM OLD.paid_at AND NEW.paid_at IS NOT NULL)
      OR (NEW.deposit_paid_at IS DISTINCT FROM OLD.deposit_paid_at AND NEW.deposit_paid_at IS NOT NULL)
      OR (_balance_drop > _total_drop);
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
$function$;

-- 3. Payment ledger guard: every signed-in write needs the payment permission.
CREATE OR REPLACE FUNCTION public.guard_invoice_payment_ledger()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _allowed boolean := false;
  _needs_approval boolean := false;
BEGIN
  IF auth.uid() IS NOT NULL THEN
    SELECT p.allowed, p.requires_approval INTO _allowed, _needs_approval
      FROM public.has_permission(auth.uid(), 'invoice.record_payment') p;
    IF NOT COALESCE(_allowed, false) OR COALESCE(_needs_approval, false) THEN
      RAISE EXCEPTION 'Changing the invoice payment ledger requires the invoice.record_payment permission'
        USING ERRCODE = '42501';
    END IF;
  END IF;
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END
$function$;

REVOKE ALL ON FUNCTION public.guard_invoice_payment_ledger() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS guard_invoice_payment_ledger ON public.invoice_payments;
CREATE TRIGGER guard_invoice_payment_ledger
  BEFORE INSERT OR UPDATE OR DELETE ON public.invoice_payments
  FOR EACH ROW EXECUTE FUNCTION public.guard_invoice_payment_ledger();