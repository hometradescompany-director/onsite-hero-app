-- Restrict customer quote updates to the acceptance/decline decision only.
CREATE OR REPLACE FUNCTION public.enforce_quote_customer_decision()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Staff and service-role paths are unchanged.
  IF public.is_staff(auth.uid()) OR auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  -- A customer may only move a live quote to accepted or declined.
  IF OLD.status IS DISTINCT FROM NEW.status
     AND NEW.status::text NOT IN ('accepted', 'declined') THEN
    RAISE EXCEPTION 'Customers may only accept or decline a quote';
  END IF;

  IF OLD.status::text IN ('accepted', 'declined', 'expired', 'cancelled', 'superseded') THEN
    RAISE EXCEPTION 'This quote is no longer open for a customer decision';
  END IF;

  -- Every other column is pinned to its stored value.
  NEW.id                    := OLD.id;
  NEW.customer_id           := OLD.customer_id;
  NEW.number                := OLD.number;
  NEW.title                 := OLD.title;
  NEW.category              := OLD.category;
  NEW.subtotal              := OLD.subtotal;
  NEW.tax                   := OLD.tax;
  NEW.total                 := OLD.total;
  NEW.whats_included        := OLD.whats_included;
  NEW.conditions            := OLD.conditions;
  NEW.warranty              := OLD.warranty;
  NEW.valid_until           := OLD.valid_until;
  NEW.created_by            := OLD.created_by;
  NEW.created_at            := OLD.created_at;
  NEW.property_id           := OLD.property_id;
  NEW.public_token          := OLD.public_token;
  NEW.sent_at               := OLD.sent_at;
  NEW.locked_at             := OLD.locked_at;
  NEW.gst_rate              := OLD.gst_rate;
  NEW.deposit_pct           := OLD.deposit_pct;
  NEW.deposit_amount        := OLD.deposit_amount;
  NEW.revision_of_quote_id  := OLD.revision_of_quote_id;
  NEW.accepted_snapshot_id  := OLD.accepted_snapshot_id;

  -- Decision timestamps are set by the database, not by the caller.
  IF NEW.status::text = 'accepted' AND OLD.status::text <> 'accepted' THEN
    NEW.accepted_at := now();
    NEW.declined_at := OLD.declined_at;
  ELSIF NEW.status::text = 'declined' AND OLD.status::text <> 'declined' THEN
    NEW.declined_at := now();
    NEW.accepted_at := OLD.accepted_at;
  ELSE
    NEW.accepted_at := OLD.accepted_at;
    NEW.declined_at := OLD.declined_at;
  END IF;

  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS enforce_quote_customer_decision ON public.quotes;
CREATE TRIGGER enforce_quote_customer_decision
BEFORE UPDATE ON public.quotes
FOR EACH ROW EXECUTE FUNCTION public.enforce_quote_customer_decision();

-- Narrow the customer policy so only open quotes are reachable for a decision.
DROP POLICY IF EXISTS quotes_customer_accept ON public.quotes;
CREATE POLICY quotes_customer_accept ON public.quotes
FOR UPDATE
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.customers c
    WHERE c.id = quotes.customer_id AND c.user_id = auth.uid()
  )
  AND status::text NOT IN ('accepted', 'declined', 'expired', 'cancelled', 'superseded')
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.customers c
    WHERE c.id = quotes.customer_id AND c.user_id = auth.uid()
  )
  AND status::text IN ('accepted', 'declined')
);