-- =====================================================================
-- Construction Configuration Spine — Option Groups, Options, Selections
-- Additive: no changes to existing assemblies / quote_modules / quote_line_items
-- =====================================================================

-- 1. module_option_groups (staff policy only for now; customer read added later)
CREATE TABLE public.module_option_groups (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quote_module_id   uuid NOT NULL REFERENCES public.quote_modules(id) ON DELETE CASCADE,
  parent_option_id  uuid,
  name              text NOT NULL,
  help_text         text,
  kind              text NOT NULL DEFAULT 'single' CHECK (kind IN ('single','multi')),
  min_selections    integer NOT NULL DEFAULT 0,
  max_selections    integer,
  required          boolean NOT NULL DEFAULT false,
  position          integer NOT NULL DEFAULT 0,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.module_option_groups TO authenticated;
GRANT ALL ON public.module_option_groups TO service_role;
ALTER TABLE public.module_option_groups ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff manage module_option_groups" ON public.module_option_groups
  TO authenticated USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));
CREATE INDEX module_option_groups_module_idx ON public.module_option_groups(quote_module_id);
CREATE INDEX module_option_groups_parent_idx ON public.module_option_groups(parent_option_id);
CREATE TRIGGER trg_mog_updated_at BEFORE UPDATE ON public.module_option_groups
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_mog_event AFTER INSERT OR UPDATE ON public.module_option_groups
  FOR EACH ROW EXECUTE FUNCTION public.emit_library_event('module_option_group', 'operations');


-- 2. module_options
CREATE TABLE public.module_options (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  option_group_id   uuid NOT NULL REFERENCES public.module_option_groups(id) ON DELETE CASCADE,
  label             text NOT NULL,
  description       text,
  assembly_id       uuid REFERENCES public.assemblies(id),
  warranty_tier_id  uuid REFERENCES public.warranty_tiers(id),
  price_delta       numeric(12,2) NOT NULL DEFAULT 0,
  hours_delta       numeric(10,2) NOT NULL DEFAULT 0,
  is_default        boolean NOT NULL DEFAULT false,
  position          integer NOT NULL DEFAULT 0,
  meta              jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_active         boolean NOT NULL DEFAULT true,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.module_options TO authenticated;
GRANT ALL ON public.module_options TO service_role;
ALTER TABLE public.module_options ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff manage module_options" ON public.module_options
  TO authenticated USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));
CREATE INDEX module_options_group_idx ON public.module_options(option_group_id);
CREATE INDEX module_options_assembly_idx ON public.module_options(assembly_id);
CREATE TRIGGER trg_mo_updated_at BEFORE UPDATE ON public.module_options
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_mo_event AFTER INSERT OR UPDATE ON public.module_options
  FOR EACH ROW EXECUTE FUNCTION public.emit_library_event('module_option', 'operations');

-- Nesting FK
ALTER TABLE public.module_option_groups
  ADD CONSTRAINT module_option_groups_parent_option_fk
  FOREIGN KEY (parent_option_id) REFERENCES public.module_options(id) ON DELETE CASCADE;


-- 3. quote_module_instances
CREATE TABLE public.quote_module_instances (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quote_id          uuid NOT NULL REFERENCES public.quotes(id) ON DELETE CASCADE,
  quote_module_id   uuid NOT NULL REFERENCES public.quote_modules(id),
  line_item_id      uuid REFERENCES public.quote_line_items(id) ON DELETE SET NULL,
  label             text,
  quantity          numeric(10,2) NOT NULL DEFAULT 1,
  position          integer NOT NULL DEFAULT 0,
  notes             text,
  cached_total      numeric(12,2),
  cached_hours      numeric(10,2),
  cached_at         timestamptz,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.quote_module_instances TO authenticated;
GRANT ALL ON public.quote_module_instances TO service_role;
ALTER TABLE public.quote_module_instances ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff manage quote_module_instances" ON public.quote_module_instances
  TO authenticated USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));
CREATE POLICY "Customers read instances on their own quotes"
  ON public.quote_module_instances FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.quotes q
    JOIN public.customers c ON c.id = q.customer_id
    WHERE q.id = quote_module_instances.quote_id AND c.user_id = auth.uid()
  ));
CREATE INDEX qmi_quote_idx ON public.quote_module_instances(quote_id);
CREATE INDEX qmi_module_idx ON public.quote_module_instances(quote_module_id);
CREATE TRIGGER trg_qmi_updated_at BEFORE UPDATE ON public.quote_module_instances
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_qmi_event AFTER INSERT OR UPDATE ON public.quote_module_instances
  FOR EACH ROW EXECUTE FUNCTION public.emit_library_event('quote_module_instance', 'operations');


-- 4. quote_module_option_selections
CREATE TABLE public.quote_module_option_selections (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  instance_id       uuid NOT NULL REFERENCES public.quote_module_instances(id) ON DELETE CASCADE,
  option_group_id   uuid NOT NULL REFERENCES public.module_option_groups(id) ON DELETE CASCADE,
  option_id         uuid NOT NULL REFERENCES public.module_options(id) ON DELETE CASCADE,
  custom_value      text,
  quantity          numeric(10,2) NOT NULL DEFAULT 1,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  UNIQUE (instance_id, option_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.quote_module_option_selections TO authenticated;
GRANT ALL ON public.quote_module_option_selections TO service_role;
ALTER TABLE public.quote_module_option_selections ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff manage quote_module_option_selections"
  ON public.quote_module_option_selections
  TO authenticated USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));
CREATE POLICY "Customers read selections on their own quote instances"
  ON public.quote_module_option_selections FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.quote_module_instances qmi
    JOIN public.quotes q ON q.id = qmi.quote_id
    JOIN public.customers c ON c.id = q.customer_id
    WHERE qmi.id = quote_module_option_selections.instance_id AND c.user_id = auth.uid()
  ));
CREATE POLICY "Customers change selections on their own draft/sent quotes"
  ON public.quote_module_option_selections FOR INSERT TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.quote_module_instances qmi
    JOIN public.quotes q ON q.id = qmi.quote_id
    JOIN public.customers c ON c.id = q.customer_id
    WHERE qmi.id = quote_module_option_selections.instance_id
      AND c.user_id = auth.uid()
      AND q.status IN ('draft','sent')
  ));
CREATE INDEX qmos_instance_idx ON public.quote_module_option_selections(instance_id);
CREATE INDEX qmos_group_idx ON public.quote_module_option_selections(option_group_id);
CREATE INDEX qmos_option_idx ON public.quote_module_option_selections(option_id);
CREATE TRIGGER trg_qmos_updated_at BEFORE UPDATE ON public.quote_module_option_selections
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_qmos_event AFTER INSERT OR UPDATE OR DELETE ON public.quote_module_option_selections
  FOR EACH ROW EXECUTE FUNCTION public.emit_library_event('module_option_selection', 'operations');


-- 5. Customer read policies on groups/options (now that instances table exists)
CREATE POLICY "Customers read groups for their quote modules"
  ON public.module_option_groups FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.quote_module_instances qmi
    JOIN public.quotes q ON q.id = qmi.quote_id
    JOIN public.customers c ON c.id = q.customer_id
    WHERE qmi.quote_module_id = module_option_groups.quote_module_id
      AND c.user_id = auth.uid()
  ));

CREATE POLICY "Customers read options for their quote modules"
  ON public.module_options FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.module_option_groups g
    JOIN public.quote_module_instances qmi ON qmi.quote_module_id = g.quote_module_id
    JOIN public.quotes q ON q.id = qmi.quote_id
    JOIN public.customers c ON c.id = q.customer_id
    WHERE g.id = module_options.option_group_id AND c.user_id = auth.uid()
  ));


-- =====================================================================
-- Seed: Media Feature Wall
-- =====================================================================
DO $$
DECLARE
  v_mod uuid;
  v_g_width uuid; v_g_cab uuid; v_g_fin uuid; v_g_top uuid; v_g_wall uuid;
  v_g_fire uuid; v_g_tv uuid; v_g_light uuid; v_g_elec uuid;
  v_opt_fire_electric uuid;
  v_g_fire_electric_size uuid;
BEGIN
  INSERT INTO public.quote_modules (name, category, summary, default_price, is_active)
  VALUES ('Media Feature Wall', 'Cabinetry',
          'Configurable joinery, feature finish, fireplace and lighting package.',
          0, true)
  RETURNING id INTO v_mod;

  INSERT INTO public.module_option_groups (quote_module_id, name, kind, required, position)
  VALUES (v_mod, 'Overall Width', 'single', true, 1) RETURNING id INTO v_g_width;
  INSERT INTO public.module_options (option_group_id, label, price_delta, hours_delta, position, is_default) VALUES
    (v_g_width, '1800 mm', 0, 0, 1, true),
    (v_g_width, '2400 mm', 600, 2, 2, false),
    (v_g_width, '3000 mm', 1200, 4, 3, false),
    (v_g_width, 'Custom',  0, 0, 4, false);

  INSERT INTO public.module_option_groups (quote_module_id, name, kind, required, position)
  VALUES (v_mod, 'Cabinet Type', 'single', true, 2) RETURNING id INTO v_g_cab;
  INSERT INTO public.module_options (option_group_id, label, price_delta, hours_delta, position, is_default) VALUES
    (v_g_cab, 'IKEA BESTÅ (modified)', 900, 6, 1, true),
    (v_g_cab, 'Kaboodle (modified)',   1100, 7, 2, false),
    (v_g_cab, 'Flat Pack Cabinet',     800, 5, 3, false),
    (v_g_cab, 'Custom Cabinetry',      3800, 22, 4, false);

  INSERT INTO public.module_option_groups (quote_module_id, name, kind, required, position)
  VALUES (v_mod, 'Cabinet Finish', 'single', true, 3) RETURNING id INTO v_g_fin;
  INSERT INTO public.module_options (option_group_id, label, price_delta, position, is_default) VALUES
    (v_g_fin, 'White Melamine', 0, 1, true),
    (v_g_fin, 'Polytec',        350, 2, false),
    (v_g_fin, 'Laminex',        420, 3, false),
    (v_g_fin, '2 Pack',         1400, 4, false),
    (v_g_fin, 'Timber Veneer',  1900, 5, false);

  INSERT INTO public.module_option_groups (quote_module_id, name, kind, required, position)
  VALUES (v_mod, 'Top Material', 'single', true, 4) RETURNING id INTO v_g_top;
  INSERT INTO public.module_options (option_group_id, label, price_delta, position, is_default) VALUES
    (v_g_top, 'Laminated MDF', 0, 1, true),
    (v_g_top, 'Timber',        550, 2, false),
    (v_g_top, 'Stone',         1400, 3, false),
    (v_g_top, 'Dekton',        2100, 4, false);

  INSERT INTO public.module_option_groups (quote_module_id, name, kind, required, position)
  VALUES (v_mod, 'Feature Wall Finish', 'single', true, 5) RETURNING id INTO v_g_wall;
  INSERT INTO public.module_options (option_group_id, label, price_delta, position, is_default) VALUES
    (v_g_wall, 'Painted',           400, 1, true),
    (v_g_wall, 'Slatted Timber',    1600, 2, false),
    (v_g_wall, 'Acoustic Slats',    1900, 3, false),
    (v_g_wall, 'Stone',             2800, 4, false),
    (v_g_wall, 'Venetian Plaster',  2400, 5, false),
    (v_g_wall, 'VJ Panels',         900, 6, false);

  INSERT INTO public.module_option_groups (quote_module_id, name, kind, required, position)
  VALUES (v_mod, 'Fireplace', 'single', true, 6) RETURNING id INTO v_g_fire;
  INSERT INTO public.module_options (option_group_id, label, price_delta, position, is_default)
    VALUES (v_g_fire, 'None', 0, 1, true);
  INSERT INTO public.module_options (option_group_id, label, price_delta, position)
    VALUES (v_g_fire, 'Electric', 900, 2) RETURNING id INTO v_opt_fire_electric;
  INSERT INTO public.module_options (option_group_id, label, price_delta, position) VALUES
    (v_g_fire, 'Ethanol', 1400, 3),
    (v_g_fire, 'Gas',     3200, 4);

  INSERT INTO public.module_option_groups (quote_module_id, parent_option_id, name, kind, required, position)
  VALUES (v_mod, v_opt_fire_electric, 'Electric Fireplace Size', 'single', true, 1)
  RETURNING id INTO v_g_fire_electric_size;
  INSERT INTO public.module_options (option_group_id, label, price_delta, position, is_default) VALUES
    (v_g_fire_electric_size, '50"', 0, 1, true),
    (v_g_fire_electric_size, '60"', 300, 2, false),
    (v_g_fire_electric_size, '72"', 700, 3, false);

  INSERT INTO public.module_option_groups (quote_module_id, name, kind, required, position)
  VALUES (v_mod, 'TV Size', 'single', true, 7) RETURNING id INTO v_g_tv;
  INSERT INTO public.module_options (option_group_id, label, price_delta, position, is_default) VALUES
    (v_g_tv, 'Existing', 0, 1, true),
    (v_g_tv, '55"',      0, 2, false),
    (v_g_tv, '65"',      0, 3, false),
    (v_g_tv, '75"',      0, 4, false),
    (v_g_tv, '85"',      0, 5, false);

  INSERT INTO public.module_option_groups (quote_module_id, name, kind, required, position)
  VALUES (v_mod, 'Lighting', 'multi', false, 8) RETURNING id INTO v_g_light;
  INSERT INTO public.module_options (option_group_id, label, price_delta, position) VALUES
    (v_g_light, 'Under Cabinet', 280, 1),
    (v_g_light, 'Behind TV',     240, 2),
    (v_g_light, 'Shelves',       220, 3),
    (v_g_light, 'RGB',           380, 4),
    (v_g_light, 'Warm White',    180, 5);

  INSERT INTO public.module_option_groups (quote_module_id, name, kind, required, position)
  VALUES (v_mod, 'Electrical', 'multi', false, 9) RETURNING id INTO v_g_elec;
  INSERT INTO public.module_options (option_group_id, label, price_delta, position, is_default) VALUES
    (v_g_elec, 'Existing GPO',    0, 1, true),
    (v_g_elec, 'New Power',       420, 2, false),
    (v_g_elec, 'HDMI',            120, 3, false),
    (v_g_elec, 'Data',            120, 4, false),
    (v_g_elec, 'Conduit',         90,  5, false),
    (v_g_elec, 'Speaker Wiring',  260, 6, false);
END $$;
