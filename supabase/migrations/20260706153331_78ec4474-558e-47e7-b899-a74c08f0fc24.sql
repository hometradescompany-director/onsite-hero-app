-- Universal Registry Framework — runtime enforcement tables + health view.

-- 1) registry_definitions: runtime mirror of the TS manifest.
CREATE TABLE public.registry_definitions (
  kind          text PRIMARY KEY,
  name          text NOT NULL,
  pillar        text NOT NULL,
  status        text NOT NULL CHECK (status IN ('live','partial','contract','planned')),
  description   text,
  owner_module  text,
  event_prefix  text,
  table_names   text[] NOT NULL DEFAULT '{}',
  permission_keys text[] NOT NULL DEFAULT '{}',
  duties        jsonb NOT NULL DEFAULT '{}'::jsonb,
  promoted_at   timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.registry_definitions TO authenticated;
GRANT ALL ON public.registry_definitions TO service_role;
ALTER TABLE public.registry_definitions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "staff read registry_definitions" ON public.registry_definitions
  FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));
CREATE POLICY "admin write registry_definitions" ON public.registry_definitions
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'owner'))
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'owner'));
CREATE TRIGGER trg_registry_definitions_updated
  BEFORE UPDATE ON public.registry_definitions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 2) registry_provenance: polymorphic provenance rows for any registry entity.
CREATE TABLE public.registry_provenance (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_kind    text NOT NULL,
  entity_id      text NOT NULL,
  source         text NOT NULL,
  source_ref     text,
  captured_at    timestamptz NOT NULL DEFAULT now(),
  confidence     numeric,
  actor_user_id  uuid,
  metadata       jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_registry_provenance_entity
  ON public.registry_provenance (entity_kind, entity_id, captured_at DESC);
GRANT SELECT, INSERT ON public.registry_provenance TO authenticated;
GRANT ALL ON public.registry_provenance TO service_role;
ALTER TABLE public.registry_provenance ENABLE ROW LEVEL SECURITY;
CREATE POLICY "staff read registry_provenance" ON public.registry_provenance
  FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));
CREATE POLICY "staff insert registry_provenance" ON public.registry_provenance
  FOR INSERT TO authenticated WITH CHECK (public.is_staff(auth.uid()));

-- 3) registry_subscriptions: declares which registries listen to which events.
CREATE TABLE public.registry_subscriptions (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  registry_kind   text NOT NULL REFERENCES public.registry_definitions(kind) ON DELETE CASCADE,
  event_pattern   text NOT NULL,
  handler         text,
  notes           text,
  is_active       boolean NOT NULL DEFAULT true,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  UNIQUE (registry_kind, event_pattern)
);
GRANT SELECT ON public.registry_subscriptions TO authenticated;
GRANT ALL ON public.registry_subscriptions TO service_role;
ALTER TABLE public.registry_subscriptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "staff read registry_subscriptions" ON public.registry_subscriptions
  FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));
CREATE POLICY "admin write registry_subscriptions" ON public.registry_subscriptions
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'owner'))
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'owner'));
CREATE TRIGGER trg_registry_subscriptions_updated
  BEFORE UPDATE ON public.registry_subscriptions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 4) registry_health view: per-registry live stats. Zero duplicate storage.
CREATE OR REPLACE VIEW public.registry_health AS
SELECT
  d.kind,
  d.pillar,
  d.status,
  d.event_prefix,
  (SELECT max(occurred_at) FROM public.system_events e
    WHERE e.cell_kind = d.kind
       OR (d.event_prefix IS NOT NULL AND e.name LIKE d.event_prefix || '%')) AS last_event_at,
  (SELECT count(*) FROM public.system_events e
    WHERE e.cell_kind = d.kind
       OR (d.event_prefix IS NOT NULL AND e.name LIKE d.event_prefix || '%')) AS event_count,
  (SELECT count(*) FROM public.registry_provenance p
    WHERE p.entity_kind = d.kind) AS provenance_count,
  (SELECT count(*) FROM public.registry_subscriptions s
    WHERE s.registry_kind = d.kind AND s.is_active) AS subscription_count
FROM public.registry_definitions d;
GRANT SELECT ON public.registry_health TO authenticated;
GRANT ALL ON public.registry_health TO service_role;