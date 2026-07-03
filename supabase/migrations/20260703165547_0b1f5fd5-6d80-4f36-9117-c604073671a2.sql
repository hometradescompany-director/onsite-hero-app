
-- Generic snapshot trigger: reads price column named by TG_ARGV[0], writes cost_history row.
CREATE OR REPLACE FUNCTION public.snapshot_cost_change()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_col      TEXT := TG_ARGV[0];   -- price column on the source row
  v_kind     TEXT := TG_ARGV[1];   -- entity kind label
  v_type     TEXT := TG_ARGV[2];   -- cost_type label (e.g. 'unit_cost', 'labour_rate')
  v_unit_col TEXT := TG_ARGV[3];   -- optional unit column
  v_new_val  NUMERIC;
  v_old_val  NUMERIC;
  v_unit     TEXT;
  v_now      TIMESTAMPTZ := now();
BEGIN
  EXECUTE format('SELECT ($1).%I::numeric', v_col) INTO v_new_val USING NEW;
  IF TG_OP = 'UPDATE' THEN
    EXECUTE format('SELECT ($1).%I::numeric', v_col) INTO v_old_val USING OLD;
    IF v_new_val IS NOT DISTINCT FROM v_old_val THEN RETURN NEW; END IF;
  END IF;
  IF v_new_val IS NULL THEN RETURN NEW; END IF;
  IF v_unit_col IS NOT NULL AND length(v_unit_col) > 0 THEN
    BEGIN
      EXECUTE format('SELECT ($1).%I::text', v_unit_col) INTO v_unit USING NEW;
    EXCEPTION WHEN undefined_column THEN v_unit := NULL;
    END;
  END IF;

  -- Close the current open window for this entity + cost_type.
  UPDATE public.cost_history
     SET effective_to = v_now
   WHERE entity_kind = v_kind
     AND entity_id   = NEW.id
     AND cost_type   = v_type
     AND effective_to IS NULL;

  INSERT INTO public.cost_history
    (entity_kind, entity_id, cost_type, amount, currency, unit, source, source_ref, effective_from, reason, metadata)
  VALUES
    (v_kind, NEW.id, v_type, v_new_val, 'AUD', v_unit,
     'auto:'||TG_TABLE_NAME, v_col, v_now,
     CASE WHEN TG_OP='INSERT' THEN 'initial' ELSE 'auto-snapshot on update' END,
     jsonb_build_object('op', TG_OP, 'column', v_col));
  RETURN NEW;
END $$;

-- Attach to price-bearing tables ---------------------------------------------
DROP TRIGGER IF EXISTS material_catalog_cost_snapshot ON public.material_catalog;
CREATE TRIGGER material_catalog_cost_snapshot
  AFTER INSERT OR UPDATE OF unit_cost ON public.material_catalog
  FOR EACH ROW EXECUTE FUNCTION public.snapshot_cost_change('unit_cost', 'material', 'unit_cost', 'default_unit');

DROP TRIGGER IF EXISTS labour_tasks_cost_snapshot ON public.labour_tasks;
CREATE TRIGGER labour_tasks_cost_snapshot
  AFTER INSERT OR UPDATE OF default_rate ON public.labour_tasks
  FOR EACH ROW EXECUTE FUNCTION public.snapshot_cost_change('default_rate', 'labour_task', 'labour_rate', '');

DROP TRIGGER IF EXISTS equipment_cost_snapshot ON public.equipment;
CREATE TRIGGER equipment_cost_snapshot
  AFTER INSERT OR UPDATE OF daily_rate ON public.equipment
  FOR EACH ROW EXECUTE FUNCTION public.snapshot_cost_change('daily_rate', 'equipment', 'daily_rate', '');

DROP TRIGGER IF EXISTS assemblies_cost_snapshot ON public.assemblies;
CREATE TRIGGER assemblies_cost_snapshot
  AFTER INSERT OR UPDATE OF default_price ON public.assemblies
  FOR EACH ROW EXECUTE FUNCTION public.snapshot_cost_change('default_price', 'assembly', 'sell_price', '');

-- Backfill: one initial row per existing record that has a price -------------
INSERT INTO public.cost_history (entity_kind, entity_id, cost_type, amount, currency, unit, source, effective_from, reason)
SELECT 'material', id, 'unit_cost', unit_cost, 'AUD', default_unit, 'backfill:material_catalog', COALESCE(updated_at, created_at, now()), 'initial backfill'
  FROM public.material_catalog
 WHERE unit_cost IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM public.cost_history c WHERE c.entity_kind='material' AND c.entity_id=material_catalog.id AND c.cost_type='unit_cost');

INSERT INTO public.cost_history (entity_kind, entity_id, cost_type, amount, currency, source, effective_from, reason)
SELECT 'labour_task', id, 'labour_rate', default_rate, 'AUD', 'backfill:labour_tasks', COALESCE(updated_at, created_at, now()), 'initial backfill'
  FROM public.labour_tasks
 WHERE default_rate IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM public.cost_history c WHERE c.entity_kind='labour_task' AND c.entity_id=labour_tasks.id AND c.cost_type='labour_rate');

INSERT INTO public.cost_history (entity_kind, entity_id, cost_type, amount, currency, source, effective_from, reason)
SELECT 'equipment', id, 'daily_rate', daily_rate, 'AUD', 'backfill:equipment', COALESCE(updated_at, created_at, now()), 'initial backfill'
  FROM public.equipment
 WHERE daily_rate IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM public.cost_history c WHERE c.entity_kind='equipment' AND c.entity_id=equipment.id AND c.cost_type='daily_rate');

INSERT INTO public.cost_history (entity_kind, entity_id, cost_type, amount, currency, source, effective_from, reason)
SELECT 'assembly', id, 'sell_price', default_price, 'AUD', 'backfill:assemblies', COALESCE(updated_at, created_at, now()), 'initial backfill'
  FROM public.assemblies
 WHERE default_price IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM public.cost_history c WHERE c.entity_kind='assembly' AND c.entity_id=assemblies.id AND c.cost_type='sell_price');
