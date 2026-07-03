
-- =========================================================================
-- HTC Hub — Library → Assembly → Quote Module spine (non-destructive)
-- =========================================================================

-- ---------- 0. Shared helpers ---------------------------------------------

-- Generic event emitter: inserts into system_events for library mutations.
CREATE OR REPLACE FUNCTION public.emit_library_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_kind text := TG_ARGV[0];       -- e.g. 'material', 'assembly'
  v_pillar text := COALESCE(TG_ARGV[1], 'operations');
  v_verb text;
  v_id uuid;
  v_is_active boolean;
BEGIN
  IF TG_OP = 'INSERT' THEN
    v_verb := 'created';
    v_id := NEW.id;
  ELSIF TG_OP = 'UPDATE' THEN
    v_id := NEW.id;
    BEGIN
      v_is_active := NEW.is_active;
      IF OLD.is_active IS DISTINCT FROM NEW.is_active AND NEW.is_active = false THEN
        v_verb := 'archived';
      ELSE
        v_verb := 'updated';
      END IF;
    EXCEPTION WHEN undefined_column THEN
      v_verb := 'updated';
    END;
  ELSE
    RETURN NEW;
  END IF;

  INSERT INTO public.system_events (name, pillar, cell_kind, cell_id, payload, occurred_at)
  VALUES (
    v_kind || '.' || v_verb,
    v_pillar,
    v_kind,
    v_id::text,
    jsonb_build_object('op', TG_OP, 'table', TG_TABLE_NAME),
    now()
  );
  RETURN NEW;
END;
$$;

-- Shared updated_at trigger already exists as public.set_updated_at()

-- ---------- 1. Extend existing reusable tables (non-destructive) ----------

-- material_catalog → materials library
ALTER TABLE public.material_catalog
  ADD COLUMN IF NOT EXISTS unit_cost numeric,
  ADD COLUMN IF NOT EXISTS version_number integer NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS superseded_by_id uuid REFERENCES public.material_catalog(id),
  ADD COLUMN IF NOT EXISTS effective_from timestamptz DEFAULT now(),
  ADD COLUMN IF NOT EXISTS effective_to   timestamptz,
  ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS archived_at timestamptz,
  ADD COLUMN IF NOT EXISTS archived_reason text,
  ADD COLUMN IF NOT EXISTS source_module text,
  ADD COLUMN IF NOT EXISTS source_record_id text,
  ADD COLUMN IF NOT EXISTS synced_at timestamptz,
  ADD COLUMN IF NOT EXISTS sync_status text,
  ADD COLUMN IF NOT EXISTS sync_notes text;

DROP TRIGGER IF EXISTS trg_material_catalog_event ON public.material_catalog;
CREATE TRIGGER trg_material_catalog_event
  AFTER INSERT OR UPDATE ON public.material_catalog
  FOR EACH ROW EXECUTE FUNCTION public.emit_library_event('material','operations');

-- suppliers
ALTER TABLE public.suppliers
  ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS archived_at timestamptz,
  ADD COLUMN IF NOT EXISTS archived_reason text,
  ADD COLUMN IF NOT EXISTS source_module text,
  ADD COLUMN IF NOT EXISTS source_record_id text,
  ADD COLUMN IF NOT EXISTS synced_at timestamptz,
  ADD COLUMN IF NOT EXISTS sync_status text,
  ADD COLUMN IF NOT EXISTS sync_notes text;

DROP TRIGGER IF EXISTS trg_suppliers_event ON public.suppliers;
CREATE TRIGGER trg_suppliers_event
  AFTER INSERT OR UPDATE ON public.suppliers
  FOR EACH ROW EXECUTE FUNCTION public.emit_library_event('supplier','operations');

-- pricing_templates
ALTER TABLE public.pricing_templates
  ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS archived_at timestamptz,
  ADD COLUMN IF NOT EXISTS source_module text,
  ADD COLUMN IF NOT EXISTS source_record_id text,
  ADD COLUMN IF NOT EXISTS synced_at timestamptz,
  ADD COLUMN IF NOT EXISTS sync_status text,
  ADD COLUMN IF NOT EXISTS sync_notes text;

-- message_templates
ALTER TABLE public.message_templates
  ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS archived_at timestamptz,
  ADD COLUMN IF NOT EXISTS source_module text,
  ADD COLUMN IF NOT EXISTS source_record_id text,
  ADD COLUMN IF NOT EXISTS synced_at timestamptz,
  ADD COLUMN IF NOT EXISTS sync_status text;

-- quote_line_items: optional traceability back to the new library (nullable, harmless to old rows)
ALTER TABLE public.quote_line_items
  ADD COLUMN IF NOT EXISTS assembly_id uuid,
  ADD COLUMN IF NOT EXISTS quote_module_id uuid,
  ADD COLUMN IF NOT EXISTS source_library_kind text,
  ADD COLUMN IF NOT EXISTS source_library_id uuid,
  ADD COLUMN IF NOT EXISTS synced_at timestamptz;

-- ---------- 2. New library tables -----------------------------------------

-- SOPs
CREATE TABLE IF NOT EXISTS public.sops (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  category text,
  body text,
  steps jsonb NOT NULL DEFAULT '[]'::jsonb,
  version_number integer NOT NULL DEFAULT 1,
  superseded_by_id uuid REFERENCES public.sops(id),
  effective_from timestamptz DEFAULT now(),
  effective_to   timestamptz,
  is_active boolean NOT NULL DEFAULT true,
  archived_at timestamptz,
  archived_reason text,
  source_module text,
  source_record_id text,
  synced_at timestamptz,
  sync_status text,
  sync_notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.sops TO authenticated;
GRANT ALL ON public.sops TO service_role;
ALTER TABLE public.sops ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff manage sops" ON public.sops
  FOR ALL TO authenticated USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));
CREATE TRIGGER trg_sops_updated_at BEFORE UPDATE ON public.sops
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_sops_event AFTER INSERT OR UPDATE ON public.sops
  FOR EACH ROW EXECUTE FUNCTION public.emit_library_event('sop','operations');

-- Labour tasks
CREATE TABLE IF NOT EXISTS public.labour_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  category text,
  description text,
  default_hours numeric,
  skill_level text,
  default_rate numeric,
  sop_id uuid REFERENCES public.sops(id),
  version_number integer NOT NULL DEFAULT 1,
  superseded_by_id uuid REFERENCES public.labour_tasks(id),
  effective_from timestamptz DEFAULT now(),
  effective_to   timestamptz,
  is_active boolean NOT NULL DEFAULT true,
  archived_at timestamptz,
  archived_reason text,
  source_module text,
  source_record_id text,
  synced_at timestamptz,
  sync_status text,
  sync_notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.labour_tasks TO authenticated;
GRANT ALL ON public.labour_tasks TO service_role;
ALTER TABLE public.labour_tasks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff manage labour_tasks" ON public.labour_tasks
  FOR ALL TO authenticated USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));
CREATE TRIGGER trg_labour_tasks_updated_at BEFORE UPDATE ON public.labour_tasks
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_labour_tasks_event AFTER INSERT OR UPDATE ON public.labour_tasks
  FOR EACH ROW EXECUTE FUNCTION public.emit_library_event('labour_task','operations');

-- Equipment / tools (reusable catalog; property_assets remains the per-site installed instance)
CREATE TABLE IF NOT EXISTS public.equipment (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  category text,
  brand text,
  model text,
  daily_rate numeric,
  notes text,
  is_active boolean NOT NULL DEFAULT true,
  archived_at timestamptz,
  archived_reason text,
  source_module text,
  source_record_id text,
  synced_at timestamptz,
  sync_status text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.equipment TO authenticated;
GRANT ALL ON public.equipment TO service_role;
ALTER TABLE public.equipment ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff manage equipment" ON public.equipment
  FOR ALL TO authenticated USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));
CREATE TRIGGER trg_equipment_updated_at BEFORE UPDATE ON public.equipment
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_equipment_event AFTER INSERT OR UPDATE ON public.equipment
  FOR EACH ROW EXECUTE FUNCTION public.emit_library_event('equipment','operations');

-- Safety notes
CREATE TABLE IF NOT EXISTS public.safety_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  category text,
  severity text,
  body text,
  is_active boolean NOT NULL DEFAULT true,
  archived_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.safety_notes TO authenticated;
GRANT ALL ON public.safety_notes TO service_role;
ALTER TABLE public.safety_notes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff manage safety_notes" ON public.safety_notes
  FOR ALL TO authenticated USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));
CREATE TRIGGER trg_safety_notes_updated_at BEFORE UPDATE ON public.safety_notes
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_safety_notes_event AFTER INSERT OR UPDATE ON public.safety_notes
  FOR EACH ROW EXECUTE FUNCTION public.emit_library_event('safety_note','operations');

-- Warranty tiers
CREATE TABLE IF NOT EXISTS public.warranty_tiers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  duration_months integer,
  coverage text,
  version_number integer NOT NULL DEFAULT 1,
  superseded_by_id uuid REFERENCES public.warranty_tiers(id),
  effective_from timestamptz DEFAULT now(),
  effective_to   timestamptz,
  is_active boolean NOT NULL DEFAULT true,
  archived_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.warranty_tiers TO authenticated;
GRANT ALL ON public.warranty_tiers TO service_role;
ALTER TABLE public.warranty_tiers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff manage warranty_tiers" ON public.warranty_tiers
  FOR ALL TO authenticated USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));
CREATE TRIGGER trg_warranty_tiers_updated_at BEFORE UPDATE ON public.warranty_tiers
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_warranty_tiers_event AFTER INSERT OR UPDATE ON public.warranty_tiers
  FOR EACH ROW EXECUTE FUNCTION public.emit_library_event('warranty_tier','operations');

-- Assemblies (bundle of library items)
CREATE TABLE IF NOT EXISTS public.assemblies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  category text,
  description text,
  default_price numeric,
  warranty_tier_id uuid REFERENCES public.warranty_tiers(id),
  version_number integer NOT NULL DEFAULT 1,
  superseded_by_id uuid REFERENCES public.assemblies(id),
  effective_from timestamptz DEFAULT now(),
  effective_to   timestamptz,
  is_active boolean NOT NULL DEFAULT true,
  archived_at timestamptz,
  archived_reason text,
  source_module text,
  source_record_id text,
  synced_at timestamptz,
  sync_status text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.assemblies TO authenticated;
GRANT ALL ON public.assemblies TO service_role;
ALTER TABLE public.assemblies ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff manage assemblies" ON public.assemblies
  FOR ALL TO authenticated USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));
CREATE TRIGGER trg_assemblies_updated_at BEFORE UPDATE ON public.assemblies
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_assemblies_event AFTER INSERT OR UPDATE ON public.assemblies
  FOR EACH ROW EXECUTE FUNCTION public.emit_library_event('assembly','operations');

-- Items inside an assembly (polymorphic reference by kind)
CREATE TABLE IF NOT EXISTS public.assembly_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  assembly_id uuid NOT NULL REFERENCES public.assemblies(id) ON DELETE CASCADE,
  item_kind text NOT NULL,   -- material | labour_task | equipment | sop | safety_note
  item_id uuid NOT NULL,
  quantity numeric NOT NULL DEFAULT 1,
  notes text,
  position integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS assembly_items_assembly_idx ON public.assembly_items(assembly_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.assembly_items TO authenticated;
GRANT ALL ON public.assembly_items TO service_role;
ALTER TABLE public.assembly_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff manage assembly_items" ON public.assembly_items
  FOR ALL TO authenticated USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));

-- Quote modules (sellable packages made of assemblies)
CREATE TABLE IF NOT EXISTS public.quote_modules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  category text,
  summary text,
  default_price numeric,
  warranty_tier_id uuid REFERENCES public.warranty_tiers(id),
  version_number integer NOT NULL DEFAULT 1,
  superseded_by_id uuid REFERENCES public.quote_modules(id),
  effective_from timestamptz DEFAULT now(),
  effective_to   timestamptz,
  is_active boolean NOT NULL DEFAULT true,
  archived_at timestamptz,
  archived_reason text,
  source_module text,
  source_record_id text,
  synced_at timestamptz,
  sync_status text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.quote_modules TO authenticated;
GRANT ALL ON public.quote_modules TO service_role;
ALTER TABLE public.quote_modules ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff manage quote_modules" ON public.quote_modules
  FOR ALL TO authenticated USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));
CREATE TRIGGER trg_quote_modules_updated_at BEFORE UPDATE ON public.quote_modules
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_quote_modules_event AFTER INSERT OR UPDATE ON public.quote_modules
  FOR EACH ROW EXECUTE FUNCTION public.emit_library_event('quote_module','operations');

CREATE TABLE IF NOT EXISTS public.quote_module_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quote_module_id uuid NOT NULL REFERENCES public.quote_modules(id) ON DELETE CASCADE,
  assembly_id uuid REFERENCES public.assemblies(id),
  item_kind text,
  item_id uuid,
  quantity numeric NOT NULL DEFAULT 1,
  position integer NOT NULL DEFAULT 0,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS quote_module_items_mod_idx ON public.quote_module_items(quote_module_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.quote_module_items TO authenticated;
GRANT ALL ON public.quote_module_items TO service_role;
ALTER TABLE public.quote_module_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff manage quote_module_items" ON public.quote_module_items
  FOR ALL TO authenticated USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));

-- Now that assemblies + quote_modules exist, add FK constraints on quote_line_items link columns
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'quote_line_items_assembly_fk') THEN
    ALTER TABLE public.quote_line_items
      ADD CONSTRAINT quote_line_items_assembly_fk
      FOREIGN KEY (assembly_id) REFERENCES public.assemblies(id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'quote_line_items_quote_module_fk') THEN
    ALTER TABLE public.quote_line_items
      ADD CONSTRAINT quote_line_items_quote_module_fk
      FOREIGN KEY (quote_module_id) REFERENCES public.quote_modules(id);
  END IF;
END $$;

-- ---------- 3. Tags -------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.tags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  category text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (name, category)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.tags TO authenticated;
GRANT ALL ON public.tags TO service_role;
ALTER TABLE public.tags ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff manage tags" ON public.tags
  FOR ALL TO authenticated USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));

CREATE TABLE IF NOT EXISTS public.entity_tags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tag_id uuid NOT NULL REFERENCES public.tags(id) ON DELETE CASCADE,
  entity_type text NOT NULL,
  entity_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tag_id, entity_type, entity_id)
);
CREATE INDEX IF NOT EXISTS entity_tags_entity_idx ON public.entity_tags(entity_type, entity_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.entity_tags TO authenticated;
GRANT ALL ON public.entity_tags TO service_role;
ALTER TABLE public.entity_tags ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff manage entity_tags" ON public.entity_tags
  FOR ALL TO authenticated USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));

-- ---------- 4. Migration batches + entity map -----------------------------

CREATE TABLE IF NOT EXISTS public.migration_batches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  status text NOT NULL DEFAULT 'pending', -- pending|running|completed|rolled_back|failed
  started_at timestamptz,
  completed_at timestamptz,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.migration_batches TO authenticated;
GRANT ALL ON public.migration_batches TO service_role;
ALTER TABLE public.migration_batches ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff manage migration_batches" ON public.migration_batches
  FOR ALL TO authenticated USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));
CREATE TRIGGER trg_migration_batches_updated_at BEFORE UPDATE ON public.migration_batches
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.migration_entity_map (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  migration_batch_id uuid REFERENCES public.migration_batches(id) ON DELETE SET NULL,
  old_table_name text NOT NULL,
  old_record_id text NOT NULL,
  new_table_name text NOT NULL,
  new_record_id uuid,
  migration_status text NOT NULL DEFAULT 'pending', -- pending|approved|skipped|mapped|manual
  confidence numeric,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (old_table_name, old_record_id, new_table_name)
);
CREATE INDEX IF NOT EXISTS migration_entity_map_batch_idx ON public.migration_entity_map(migration_batch_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.migration_entity_map TO authenticated;
GRANT ALL ON public.migration_entity_map TO service_role;
ALTER TABLE public.migration_entity_map ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff manage migration_entity_map" ON public.migration_entity_map
  FOR ALL TO authenticated USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));

-- Emit steward event on every map row
CREATE OR REPLACE FUNCTION public.emit_migration_map_event()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.system_events (name, pillar, cell_kind, cell_id, payload)
  VALUES ('migration.record_mapped', 'steward', 'migration_entity_map', NEW.id::text,
          jsonb_build_object(
            'batch_id', NEW.migration_batch_id,
            'old_table', NEW.old_table_name,
            'old_id', NEW.old_record_id,
            'new_table', NEW.new_table_name,
            'new_id', NEW.new_record_id,
            'status', NEW.migration_status,
            'confidence', NEW.confidence));
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_migration_entity_map_event ON public.migration_entity_map;
CREATE TRIGGER trg_migration_entity_map_event
  AFTER INSERT OR UPDATE ON public.migration_entity_map
  FOR EACH ROW EXECUTE FUNCTION public.emit_migration_map_event();

-- ---------- 5. Data quality helper view -----------------------------------

-- Flags reusable library records that are missing critical fields.
CREATE OR REPLACE VIEW public.library_quality_flags AS
  SELECT 'material'::text AS kind, id, name,
         ARRAY_REMOVE(ARRAY[
           CASE WHEN default_unit IS NULL THEN 'missing_unit' END,
           CASE WHEN COALESCE(unit_cost, last_unit_price) IS NULL THEN 'missing_cost' END,
           CASE WHEN last_supplier_id IS NULL AND last_supplier IS NULL THEN 'missing_supplier' END,
           CASE WHEN category IS NULL THEN 'missing_category' END
         ], NULL) AS flags
  FROM public.material_catalog WHERE is_active
  UNION ALL
  SELECT 'labour_task', id, name,
         ARRAY_REMOVE(ARRAY[
           CASE WHEN default_hours IS NULL THEN 'missing_labour_hours' END,
           CASE WHEN sop_id IS NULL THEN 'missing_sop' END,
           CASE WHEN category IS NULL THEN 'missing_category' END
         ], NULL)
  FROM public.labour_tasks WHERE is_active
  UNION ALL
  SELECT 'assembly', id, name,
         ARRAY_REMOVE(ARRAY[
           CASE WHEN warranty_tier_id IS NULL THEN 'missing_warranty' END,
           CASE WHEN category IS NULL THEN 'missing_category' END
         ], NULL)
  FROM public.assemblies WHERE is_active;

GRANT SELECT ON public.library_quality_flags TO authenticated;

-- ---------- 6. Compatibility view (legacy 'vendors' name) -----------------
CREATE OR REPLACE VIEW public.vendors AS SELECT * FROM public.suppliers;
GRANT SELECT ON public.vendors TO authenticated;
