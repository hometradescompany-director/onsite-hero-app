CREATE TABLE public.external_entity_map (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid NOT NULL REFERENCES public.gateway_clients(id) ON DELETE RESTRICT,
  external_type text NOT NULL,
  external_id text NOT NULL,
  atlas_entity_kind text NOT NULL,
  atlas_entity_id uuid NOT NULL DEFAULT gen_random_uuid(),
  label text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  enabled boolean NOT NULL DEFAULT true,
  reconciled_by uuid,
  reconciled_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX external_entity_map_identity_uniq
  ON public.external_entity_map (client_id, external_type, external_id);

CREATE INDEX external_entity_map_atlas_idx
  ON public.external_entity_map (atlas_entity_kind, atlas_entity_id);

GRANT SELECT ON public.external_entity_map TO authenticated;
GRANT ALL ON public.external_entity_map TO service_role;

ALTER TABLE public.external_entity_map ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Staff can view external entity mappings"
  ON public.external_entity_map FOR SELECT TO authenticated
  USING (public.is_staff(auth.uid()));

CREATE TRIGGER external_entity_map_set_updated_at
  BEFORE UPDATE ON public.external_entity_map
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();