CREATE TABLE public.invoice_reminder_policies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  offsets_days integer[] NOT NULL DEFAULT ARRAY[-3, 0, 7, 14],
  channel public.comm_channel NOT NULL DEFAULT 'email',
  template_body text NOT NULL,
  max_reminders integer NOT NULL DEFAULT 4 CHECK (max_reminders > 0),
  min_balance numeric(12,2) NOT NULL DEFAULT 0 CHECK (min_balance >= 0),
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.invoice_reminder_policies TO authenticated;
GRANT ALL ON public.invoice_reminder_policies TO service_role;
ALTER TABLE public.invoice_reminder_policies ENABLE ROW LEVEL SECURITY;
CREATE POLICY "invoice_reminder_policies_staff_all" ON public.invoice_reminder_policies
  FOR ALL TO authenticated
  USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));

CREATE TRIGGER invoice_reminder_policies_set_updated_at
  BEFORE UPDATE ON public.invoice_reminder_policies
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.invoice_reminder_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id uuid NOT NULL REFERENCES public.invoices(id) ON DELETE CASCADE,
  policy_id uuid REFERENCES public.invoice_reminder_policies(id) ON DELETE SET NULL,
  offset_day integer NOT NULL,
  due_date date,
  scheduled_for date,
  channel public.comm_channel NOT NULL,
  contact_handle text,
  subject text,
  body text NOT NULL,
  balance_due numeric(12,2),
  status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'sent', 'skipped', 'failed')),
  failure_reason text,
  communication_id uuid REFERENCES public.communications(id) ON DELETE SET NULL,
  sent_at timestamptz,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (invoice_id, offset_day)
);

CREATE INDEX invoice_reminder_log_invoice_idx ON public.invoice_reminder_log (invoice_id, created_at DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.invoice_reminder_log TO authenticated;
GRANT ALL ON public.invoice_reminder_log TO service_role;
ALTER TABLE public.invoice_reminder_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "invoice_reminder_log_staff_all" ON public.invoice_reminder_log
  FOR ALL TO authenticated
  USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));

CREATE TRIGGER invoice_reminder_log_set_updated_at
  BEFORE UPDATE ON public.invoice_reminder_log
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.emit_invoice_reminder_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  INSERT INTO public.system_events (name, pillar, cell_kind, cell_id, payload)
  VALUES (
    CASE WHEN TG_OP = 'INSERT' THEN 'invoice.reminder.queued' ELSE 'invoice.reminder.' || NEW.status END,
    'communication', 'invoice', NEW.invoice_id::text,
    jsonb_build_object('reminder_id', NEW.id, 'offset_day', NEW.offset_day, 'channel', NEW.channel,
                       'status', NEW.status, 'scheduled_for', NEW.scheduled_for, 'balance_due', NEW.balance_due));
  RETURN NEW;
END $function$;

REVOKE EXECUTE ON FUNCTION public.emit_invoice_reminder_event() FROM anon, authenticated;

CREATE TRIGGER invoice_reminder_log_emit_event
  AFTER INSERT OR UPDATE ON public.invoice_reminder_log
  FOR EACH ROW EXECUTE FUNCTION public.emit_invoice_reminder_event();

INSERT INTO public.invoice_reminder_policies (name, offsets_days, channel, template_body, max_reminders, min_balance)
VALUES (
  'Default invoice reminders',
  ARRAY[-3, 0, 7, 14],
  'email',
  'Hi {{customer_name}},' || chr(10) || chr(10) ||
  'This is a friendly reminder about invoice {{invoice_number}} for {{balance_due}}, {{due_phrase}}.' || chr(10) || chr(10) ||
  'You can view and pay it here: {{portal_link}}' || chr(10) || chr(10) ||
  'If you have already paid, please ignore this message.' || chr(10) || chr(10) ||
  'Thanks,' || chr(10) || 'HTC',
  4,
  0
);