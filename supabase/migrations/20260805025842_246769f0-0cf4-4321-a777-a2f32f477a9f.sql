CREATE TABLE public.invoice_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id uuid NOT NULL REFERENCES public.invoices(id) ON DELETE CASCADE,
  amount numeric(12,2) NOT NULL CHECK (amount > 0),
  method text NOT NULL DEFAULT 'unspecified',
  reference text,
  note text,
  is_deposit boolean NOT NULL DEFAULT false,
  paid_at timestamptz NOT NULL DEFAULT now(),
  recorded_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reversed_at timestamptz,
  reversed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reversal_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX invoice_payments_invoice_idx ON public.invoice_payments (invoice_id, paid_at DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.invoice_payments TO authenticated;
GRANT ALL ON public.invoice_payments TO service_role;

ALTER TABLE public.invoice_payments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "invoice_payments_staff_all" ON public.invoice_payments
  FOR ALL TO authenticated
  USING (public.is_staff(auth.uid()))
  WITH CHECK (public.is_staff(auth.uid()));

CREATE POLICY "invoice_payments_customer_read" ON public.invoice_payments
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.invoices i
    JOIN public.customers c ON c.id = i.customer_id
    WHERE i.id = invoice_payments.invoice_id AND c.user_id = auth.uid()
  ));

CREATE TRIGGER invoice_payments_set_updated_at
  BEFORE UPDATE ON public.invoice_payments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.emit_invoice_payment_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  event_name text;
BEGIN
  IF TG_OP = 'INSERT' THEN
    event_name := 'invoice.payment.recorded';
  ELSIF NEW.reversed_at IS NOT NULL AND OLD.reversed_at IS NULL THEN
    event_name := 'invoice.payment.reversed';
  ELSE
    event_name := 'invoice.payment.updated';
  END IF;

  INSERT INTO public.system_events (name, pillar, cell_kind, cell_id, payload)
  VALUES (event_name, 'finance', 'invoice', NEW.invoice_id::text,
          jsonb_build_object('payment_id', NEW.id, 'amount', NEW.amount, 'method', NEW.method,
                             'is_deposit', NEW.is_deposit, 'paid_at', NEW.paid_at,
                             'reversed_at', NEW.reversed_at, 'reversal_reason', NEW.reversal_reason));
  RETURN NEW;
END $function$;

REVOKE EXECUTE ON FUNCTION public.emit_invoice_payment_event() FROM anon, authenticated;

CREATE TRIGGER invoice_payments_emit_event
  AFTER INSERT OR UPDATE ON public.invoice_payments
  FOR EACH ROW EXECUTE FUNCTION public.emit_invoice_payment_event();