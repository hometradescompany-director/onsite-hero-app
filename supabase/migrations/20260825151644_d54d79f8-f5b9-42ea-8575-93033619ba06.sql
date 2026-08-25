ALTER TABLE public.diamond_runs
  ADD COLUMN IF NOT EXISTS probes_planned integer,
  ADD COLUMN IF NOT EXISTS probes_completed integer NOT NULL DEFAULT 0;

CREATE TABLE public.diamond_notification_channels (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  label text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('webhook','email')),
  destination text NOT NULL,
  events text[] NOT NULL DEFAULT '{}',
  enabled boolean NOT NULL DEFAULT true,
  signing_secret text,
  created_by uuid REFERENCES auth.users,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.diamond_notification_channels TO authenticated;
GRANT ALL ON public.diamond_notification_channels TO service_role;
ALTER TABLE public.diamond_notification_channels ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff can read Diamond notification channels"
  ON public.diamond_notification_channels FOR SELECT TO authenticated
  USING (public.is_staff(auth.uid()));

CREATE TRIGGER diamond_notification_channels_updated_at
  BEFORE UPDATE ON public.diamond_notification_channels
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.diamond_notification_deliveries (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  channel_id uuid NOT NULL REFERENCES public.diamond_notification_channels(id) ON DELETE CASCADE,
  event_name text NOT NULL,
  status text NOT NULL,
  detail text,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.diamond_notification_deliveries TO authenticated;
GRANT ALL ON public.diamond_notification_deliveries TO service_role;
ALTER TABLE public.diamond_notification_deliveries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff can read Diamond notification deliveries"
  ON public.diamond_notification_deliveries FOR SELECT TO authenticated
  USING (public.is_staff(auth.uid()));

CREATE INDEX diamond_notification_deliveries_channel_idx
  ON public.diamond_notification_deliveries (channel_id, created_at DESC);

ALTER TABLE public.diamond_runs REPLICA IDENTITY FULL;
ALTER TABLE public.diamond_probe_results REPLICA IDENTITY FULL;
ALTER TABLE public.diamond_findings REPLICA IDENTITY FULL;
ALTER TABLE public.diamond_refusals REPLICA IDENTITY FULL;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['diamond_runs','diamond_probe_results','diamond_findings','diamond_refusals']
  LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = t
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', t);
    END IF;
  END LOOP;
END $$;