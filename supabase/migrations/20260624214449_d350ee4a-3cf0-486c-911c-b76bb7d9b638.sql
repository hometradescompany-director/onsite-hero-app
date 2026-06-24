
-- ============================================================
-- BRANCH 11: Customer Communication Intake
-- Adds a multi-channel communication history layer that lives
-- alongside the existing portal `messages` table. SMS today,
-- email/whatsapp/etc later — all merge into one timeline.
-- ============================================================

-- 1) channel enum
DO $$ BEGIN
  CREATE TYPE public.comm_channel AS ENUM
    ('sms','mms','email','whatsapp','messenger','instagram','call','voicemail','portal');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.comm_direction AS ENUM ('inbound','outbound');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 2) communications table (the new event-grade store)
CREATE TABLE IF NOT EXISTS public.communications (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id   uuid REFERENCES public.customers(id) ON DELETE SET NULL,
  property_id   uuid REFERENCES public.properties(id) ON DELETE SET NULL,
  job_id        uuid REFERENCES public.jobs(id)      ON DELETE SET NULL,
  channel       public.comm_channel  NOT NULL,
  direction     public.comm_direction NOT NULL,
  contact_handle text,             -- phone number, email, handle
  body          text,
  occurred_at   timestamptz NOT NULL,
  -- Dedup: source+external_id is the natural key when present;
  -- otherwise we fall back to dedup_hash (channel|direction|handle|ts|body).
  source        text NOT NULL DEFAULT 'manual',   -- 'sms_backup_restore' | 'imazing' | 'twilio' | 'manual' | ...
  external_id   text,
  dedup_hash    text NOT NULL,
  attachments   jsonb NOT NULL DEFAULT '[]'::jsonb,
  raw           jsonb,
  created_by    uuid REFERENCES auth.users(id),
  created_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (dedup_hash)
);

CREATE INDEX IF NOT EXISTS communications_customer_idx ON public.communications(customer_id, occurred_at DESC);
CREATE INDEX IF NOT EXISTS communications_property_idx ON public.communications(property_id, occurred_at DESC);
CREATE INDEX IF NOT EXISTS communications_handle_idx   ON public.communications(contact_handle);
CREATE INDEX IF NOT EXISTS communications_channel_idx  ON public.communications(channel, occurred_at DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.communications TO authenticated;
GRANT ALL ON public.communications TO service_role;
ALTER TABLE public.communications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "comm_staff_all" ON public.communications
  USING (public.is_staff(auth.uid()))
  WITH CHECK (public.is_staff(auth.uid()));

CREATE POLICY "comm_customer_read" ON public.communications
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.customers c
                 WHERE c.id = communications.customer_id AND c.user_id = auth.uid()));

-- 3) evidence links — heuristic associations between a communication
--    and another record (quote/invoice/document/photo/job).
CREATE TABLE IF NOT EXISTS public.communication_links (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  communication_id uuid NOT NULL REFERENCES public.communications(id) ON DELETE CASCADE,
  target_kind      text NOT NULL,   -- 'quote' | 'invoice' | 'document' | 'photo' | 'job' | 'payment'
  target_id        uuid NOT NULL,
  confidence       numeric(4,3) NOT NULL DEFAULT 0.500,
  reason           text,            -- 'explicit_number' | 'time+keyword' | 'manual'
  created_at       timestamptz NOT NULL DEFAULT now(),
  UNIQUE (communication_id, target_kind, target_id)
);
CREATE INDEX IF NOT EXISTS comm_links_target_idx ON public.communication_links(target_kind, target_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.communication_links TO authenticated;
GRANT ALL ON public.communication_links TO service_role;
ALTER TABLE public.communication_links ENABLE ROW LEVEL SECURITY;
CREATE POLICY "comm_links_staff_all" ON public.communication_links
  USING (public.is_staff(auth.uid()))
  WITH CHECK (public.is_staff(auth.uid()));

-- 4) per-customer sync watermark for incremental imports
CREATE TABLE IF NOT EXISTS public.communication_sync_state (
  customer_id   uuid NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  channel       public.comm_channel NOT NULL,
  source        text NOT NULL,
  last_occurred_at timestamptz,
  last_external_id text,
  imported_count   int NOT NULL DEFAULT 0,
  updated_at    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (customer_id, channel, source)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.communication_sync_state TO authenticated;
GRANT ALL ON public.communication_sync_state TO service_role;
ALTER TABLE public.communication_sync_state ENABLE ROW LEVEL SECURITY;
CREATE POLICY "comm_sync_staff_all" ON public.communication_sync_state
  USING (public.is_staff(auth.uid()))
  WITH CHECK (public.is_staff(auth.uid()));

-- 5) helper: phone normalization (digits only, last 9 = local key)
CREATE OR REPLACE FUNCTION public.normalize_phone(p text)
RETURNS text LANGUAGE sql IMMUTABLE AS $$
  SELECT NULLIF(regexp_replace(coalesce(p,''), '[^0-9]+', '', 'g'), '')
$$;

-- 6) updated_at trigger for sync state
CREATE OR REPLACE FUNCTION public.touch_comm_sync_updated_at()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END $$;

DROP TRIGGER IF EXISTS trg_comm_sync_touch ON public.communication_sync_state;
CREATE TRIGGER trg_comm_sync_touch BEFORE UPDATE ON public.communication_sync_state
FOR EACH ROW EXECUTE FUNCTION public.touch_comm_sync_updated_at();
