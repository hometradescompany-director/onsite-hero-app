
-- 1) app_role additions
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumtypid = 'public.app_role'::regtype AND enumlabel = 'office') THEN
    ALTER TYPE public.app_role ADD VALUE 'office';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumtypid = 'public.app_role'::regtype AND enumlabel = 'estimator') THEN
    ALTER TYPE public.app_role ADD VALUE 'estimator';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumtypid = 'public.app_role'::regtype AND enumlabel = 'installer') THEN
    ALTER TYPE public.app_role ADD VALUE 'installer';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumtypid = 'public.app_role'::regtype AND enumlabel = 'apprentice') THEN
    ALTER TYPE public.app_role ADD VALUE 'apprentice';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumtypid = 'public.app_role'::regtype AND enumlabel = 'supplier') THEN
    ALTER TYPE public.app_role ADD VALUE 'supplier';
  END IF;
END$$;

-- 2) entity_relationships
CREATE TABLE IF NOT EXISTS public.entity_relationships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  from_kind TEXT NOT NULL,
  from_id UUID NOT NULL,
  to_kind TEXT NOT NULL,
  to_id UUID NOT NULL,
  relation TEXT NOT NULL,
  strength NUMERIC,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT entity_relationships_no_self CHECK (NOT (from_kind = to_kind AND from_id = to_id))
);
CREATE UNIQUE INDEX IF NOT EXISTS entity_relationships_uniq
  ON public.entity_relationships (from_kind, from_id, to_kind, to_id, relation);
CREATE INDEX IF NOT EXISTS entity_relationships_from_idx ON public.entity_relationships (from_kind, from_id);
CREATE INDEX IF NOT EXISTS entity_relationships_to_idx ON public.entity_relationships (to_kind, to_id);
CREATE INDEX IF NOT EXISTS entity_relationships_relation_idx ON public.entity_relationships (relation);
CREATE INDEX IF NOT EXISTS entity_relationships_metadata_gin ON public.entity_relationships USING gin (metadata);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.entity_relationships TO authenticated;
GRANT ALL ON public.entity_relationships TO service_role;
ALTER TABLE public.entity_relationships ENABLE ROW LEVEL SECURITY;
CREATE POLICY "staff read edges" ON public.entity_relationships FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));
CREATE POLICY "staff write edges" ON public.entity_relationships FOR INSERT TO authenticated WITH CHECK (public.is_staff(auth.uid()));
CREATE POLICY "staff update edges" ON public.entity_relationships FOR UPDATE TO authenticated USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));
CREATE POLICY "staff delete edges" ON public.entity_relationships FOR DELETE TO authenticated USING (public.is_staff(auth.uid()));
CREATE TRIGGER entity_relationships_touch BEFORE UPDATE ON public.entity_relationships FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 3) entity_attributes
CREATE TABLE IF NOT EXISTS public.entity_attributes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_kind TEXT NOT NULL,
  entity_id UUID NOT NULL,
  key TEXT NOT NULL,
  value JSONB,
  unit TEXT,
  data_type TEXT NOT NULL DEFAULT 'string',
  source TEXT,
  confidence NUMERIC,
  effective_from TIMESTAMPTZ,
  effective_to TIMESTAMPTZ,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS entity_attributes_current_uniq
  ON public.entity_attributes (entity_kind, entity_id, key) WHERE effective_to IS NULL;
CREATE INDEX IF NOT EXISTS entity_attributes_entity_idx ON public.entity_attributes (entity_kind, entity_id);
CREATE INDEX IF NOT EXISTS entity_attributes_key_idx ON public.entity_attributes (key);
CREATE INDEX IF NOT EXISTS entity_attributes_value_gin ON public.entity_attributes USING gin (value);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.entity_attributes TO authenticated;
GRANT ALL ON public.entity_attributes TO service_role;
ALTER TABLE public.entity_attributes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "staff read attrs" ON public.entity_attributes FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));
CREATE POLICY "staff write attrs" ON public.entity_attributes FOR INSERT TO authenticated WITH CHECK (public.is_staff(auth.uid()));
CREATE POLICY "staff update attrs" ON public.entity_attributes FOR UPDATE TO authenticated USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));
CREATE POLICY "staff delete attrs" ON public.entity_attributes FOR DELETE TO authenticated USING (public.is_staff(auth.uid()));
CREATE TRIGGER entity_attributes_touch BEFORE UPDATE ON public.entity_attributes FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 4) cost_history
CREATE TABLE IF NOT EXISTS public.cost_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_kind TEXT NOT NULL,
  entity_id UUID NOT NULL,
  cost_type TEXT NOT NULL,
  amount NUMERIC(14,4) NOT NULL,
  currency TEXT NOT NULL DEFAULT 'AUD',
  unit TEXT,
  supplier_id UUID REFERENCES public.suppliers(id) ON DELETE SET NULL,
  source TEXT,
  source_ref TEXT,
  effective_from TIMESTAMPTZ NOT NULL DEFAULT now(),
  effective_to TIMESTAMPTZ,
  reason TEXT,
  changed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS cost_history_entity_idx ON public.cost_history (entity_kind, entity_id, effective_from DESC);
CREATE INDEX IF NOT EXISTS cost_history_supplier_idx ON public.cost_history (supplier_id);
CREATE INDEX IF NOT EXISTS cost_history_current_idx ON public.cost_history (entity_kind, entity_id) WHERE effective_to IS NULL;
GRANT SELECT, INSERT, UPDATE ON public.cost_history TO authenticated;
GRANT ALL ON public.cost_history TO service_role;
ALTER TABLE public.cost_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY "staff read costs" ON public.cost_history FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));
CREATE POLICY "staff write costs" ON public.cost_history FOR INSERT TO authenticated WITH CHECK (public.is_staff(auth.uid()));
CREATE POLICY "staff close costs" ON public.cost_history FOR UPDATE TO authenticated USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));

-- 5) Steward event bridges
CREATE OR REPLACE FUNCTION public.emit_relationship_event()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_verb TEXT; v_row RECORD;
BEGIN
  IF TG_OP = 'INSERT' THEN v_verb := 'linked'; v_row := NEW;
  ELSIF TG_OP = 'DELETE' THEN v_verb := 'unlinked'; v_row := OLD;
  ELSE v_verb := 'updated'; v_row := NEW; END IF;
  INSERT INTO public.system_events (name, pillar, cell_kind, cell_id, payload)
  VALUES ('relationship.' || v_verb, 'steward', v_row.from_kind, v_row.from_id::text,
          jsonb_build_object('to_kind', v_row.to_kind, 'to_id', v_row.to_id, 'relation', v_row.relation, 'op', TG_OP));
  RETURN CASE WHEN TG_OP='DELETE' THEN OLD ELSE NEW END;
END $$;
CREATE TRIGGER entity_relationships_event AFTER INSERT OR UPDATE OR DELETE ON public.entity_relationships
FOR EACH ROW EXECUTE FUNCTION public.emit_relationship_event();

CREATE OR REPLACE FUNCTION public.emit_attribute_event()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_verb TEXT; v_row RECORD;
BEGIN
  IF TG_OP='INSERT' THEN v_verb:='set'; v_row:=NEW;
  ELSIF TG_OP='DELETE' THEN v_verb:='removed'; v_row:=OLD;
  ELSE v_verb:='changed'; v_row:=NEW; END IF;
  INSERT INTO public.system_events (name, pillar, cell_kind, cell_id, payload)
  VALUES ('attribute.' || v_verb, 'intelligence', v_row.entity_kind, v_row.entity_id::text,
          jsonb_build_object('key', v_row.key, 'unit', v_row.unit, 'op', TG_OP));
  RETURN CASE WHEN TG_OP='DELETE' THEN OLD ELSE NEW END;
END $$;
CREATE TRIGGER entity_attributes_event AFTER INSERT OR UPDATE OR DELETE ON public.entity_attributes
FOR EACH ROW EXECUTE FUNCTION public.emit_attribute_event();

CREATE OR REPLACE FUNCTION public.emit_cost_event()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.system_events (name, pillar, cell_kind, cell_id, payload)
  VALUES ('cost.recorded', 'intelligence', NEW.entity_kind, NEW.entity_id::text,
          jsonb_build_object('cost_type', NEW.cost_type, 'amount', NEW.amount, 'currency', NEW.currency,
                             'supplier_id', NEW.supplier_id, 'effective_from', NEW.effective_from));
  RETURN NEW;
END $$;
CREATE TRIGGER cost_history_event AFTER INSERT ON public.cost_history
FOR EACH ROW EXECUTE FUNCTION public.emit_cost_event();

-- 6) knowledge_graph_edges view
CREATE OR REPLACE VIEW public.knowledge_graph_edges AS
  SELECT id, from_kind, from_id, to_kind, to_id, relation, metadata, created_at
    FROM public.entity_relationships
  UNION ALL
  SELECT cp.id, 'customer'::text, cp.customer_id, 'property'::text, cp.property_id,
         COALESCE(cp.role, 'linked'),
         jsonb_build_object('is_primary', cp.is_primary, 'valid_from', cp.valid_from, 'valid_to', cp.valid_to),
         cp.created_at
    FROM public.customer_properties cp
   WHERE cp.valid_to IS NULL;
GRANT SELECT ON public.knowledge_graph_edges TO authenticated, service_role;

-- 7) dependency_map view (uses item_kind/item_id shape)
CREATE OR REPLACE VIEW public.dependency_map AS
  SELECT ai.item_kind AS from_kind, ai.item_id AS from_id,
         'assembly'::text AS to_kind, ai.assembly_id AS to_id,
         'used_in'::text AS relation
    FROM public.assembly_items ai
   WHERE ai.item_id IS NOT NULL
  UNION ALL
  SELECT COALESCE(qmi.item_kind, 'assembly')::text,
         COALESCE(qmi.item_id, qmi.assembly_id),
         'quote_module'::text, qmi.quote_module_id, 'used_in'
    FROM public.quote_module_items qmi
   WHERE COALESCE(qmi.item_id, qmi.assembly_id) IS NOT NULL
  UNION ALL
  SELECT 'quote_module'::text, qli.quote_module_id, 'quote'::text, qli.quote_id, 'used_in'
    FROM public.quote_line_items qli WHERE qli.quote_module_id IS NOT NULL
  UNION ALL
  SELECT 'assembly'::text, qli.assembly_id, 'quote'::text, qli.quote_id, 'used_in'
    FROM public.quote_line_items qli WHERE qli.assembly_id IS NOT NULL
  UNION ALL
  SELECT er.from_kind, er.from_id, er.to_kind, er.to_id, er.relation
    FROM public.entity_relationships er;
GRANT SELECT ON public.dependency_map TO authenticated, service_role;

-- 8) current_costs view
CREATE OR REPLACE VIEW public.current_costs AS
  SELECT DISTINCT ON (entity_kind, entity_id, cost_type)
         entity_kind, entity_id, cost_type, amount, currency, unit,
         supplier_id, effective_from, source
    FROM public.cost_history
   WHERE effective_to IS NULL
   ORDER BY entity_kind, entity_id, cost_type, effective_from DESC;
GRANT SELECT ON public.current_costs TO authenticated, service_role;
