-- Devices registry — first hardware-first live registry in the Kernel.

CREATE TABLE public.devices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  device_id text NOT NULL UNIQUE,
  name text,
  kind text,
  status text NOT NULL DEFAULT 'registered' CHECK (status IN ('registered','trusted','revoked','lost')),
  owner_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  linked_entity_kind text,
  linked_entity_id text,
  last_seen_at timestamptz,
  last_seen_ip text,
  public_key text,
  capabilities text[] NOT NULL DEFAULT '{}',
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_devices_owner ON public.devices (owner_user_id);
CREATE INDEX idx_devices_kind_status ON public.devices (kind, status);
CREATE INDEX idx_devices_linked_entity ON public.devices (linked_entity_kind, linked_entity_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.devices TO authenticated;
GRANT ALL ON public.devices TO service_role;

ALTER TABLE public.devices ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Staff or owner can view devices"
  ON public.devices FOR SELECT TO authenticated
  USING (public.is_staff(auth.uid()) OR owner_user_id = auth.uid());

CREATE POLICY "Admin or owner can manage devices"
  ON public.devices FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'owner'))
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'owner'));

CREATE POLICY "Device owner can heartbeat"
  ON public.devices FOR UPDATE TO authenticated
  USING (owner_user_id = auth.uid())
  WITH CHECK (owner_user_id = auth.uid());

CREATE TRIGGER trg_devices_updated
  BEFORE UPDATE ON public.devices
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Update the registry runtime mirror to reflect the live table.
UPDATE public.registry_definitions
SET status = 'live',
    table_names = ARRAY['devices'],
    promoted_at = now()
WHERE kind = 'device';
