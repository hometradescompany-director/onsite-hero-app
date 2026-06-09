
-- Steward pillar: single append-only system_events log.
-- Events are inserted by server functions (service_role) only; staff can read.

CREATE TABLE IF NOT EXISTS public.system_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,                 -- e.g. 'quote.accepted', 'job.scheduled'
  pillar text NOT NULL,               -- 'operations' | 'intelligence' | 'communications' | 'strategy' | 'steward'
  actor_user_id uuid,                 -- nullable: system-generated events have no actor
  cell_kind text,                     -- e.g. 'JobCell', 'QuoteCell'
  cell_id text,                       -- target entity id (uuid or string id)
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_system_events_name ON public.system_events(name);
CREATE INDEX IF NOT EXISTS idx_system_events_pillar ON public.system_events(pillar);
CREATE INDEX IF NOT EXISTS idx_system_events_cell ON public.system_events(cell_kind, cell_id);
CREATE INDEX IF NOT EXISTS idx_system_events_occurred_at ON public.system_events(occurred_at DESC);

GRANT SELECT ON public.system_events TO authenticated;
GRANT ALL ON public.system_events TO service_role;

ALTER TABLE public.system_events ENABLE ROW LEVEL SECURITY;

-- Read: staff only. Writes go through service_role (emit helper) so no INSERT policy.
CREATE POLICY "Staff can read system events"
  ON public.system_events
  FOR SELECT
  TO authenticated
  USING (public.is_staff(auth.uid()));
