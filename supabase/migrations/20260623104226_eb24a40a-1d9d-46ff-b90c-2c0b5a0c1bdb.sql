
-- 1) Race-safe resolve_or_create_property: return (property_id, created)
--    so callers can emit property.created exactly once.
CREATE OR REPLACE FUNCTION public.resolve_or_create_property_ex(
  _address_line1 text,
  _suburb text DEFAULT NULL,
  _state text DEFAULT NULL,
  _postcode text DEFAULT NULL
) RETURNS TABLE(property_id uuid, created boolean)
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  _hash TEXT;
  _id UUID;
  _created BOOLEAN := false;
BEGIN
  IF _address_line1 IS NULL OR length(trim(_address_line1)) = 0 THEN
    RETURN;
  END IF;
  _hash := public.normalize_address(_address_line1 || coalesce(_suburb,'') || coalesce(_postcode,''));
  SELECT id INTO _id FROM public.properties WHERE address_hash = _hash LIMIT 1;
  IF _id IS NULL THEN
    -- ON CONFLICT handles concurrent insert race
    INSERT INTO public.properties (address_line1, suburb, state, postcode)
    VALUES (_address_line1, _suburb, _state, _postcode)
    ON CONFLICT (address_hash) DO UPDATE
      SET address_line1 = public.properties.address_line1
    RETURNING id, (xmax = 0) INTO _id, _created;
  END IF;
  property_id := _id;
  created := _created;
  RETURN NEXT;
END;
$function$;

-- Also harden the legacy function with ON CONFLICT for any other callers
CREATE OR REPLACE FUNCTION public.resolve_or_create_property(
  _address_line1 text,
  _suburb text DEFAULT NULL,
  _state text DEFAULT NULL,
  _postcode text DEFAULT NULL
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE _r RECORD;
BEGIN
  SELECT * INTO _r FROM public.resolve_or_create_property_ex(_address_line1,_suburb,_state,_postcode);
  RETURN _r.property_id;
END;
$function$;

-- 2) Asset Registry — property-extension table
CREATE TABLE public.property_assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id uuid NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
  category text NOT NULL,           -- roofing|gutters|solar|hws|plumbing|electrical|exterior|interior|other
  subtype text,                     -- 'concrete tile', 'colorbond', 'inverter', 'switchboard', etc
  name text NOT NULL,               -- e.g. "Main roof", "Eastern gutter run"
  brand text,
  model text,
  serial text,
  attributes jsonb NOT NULL DEFAULT '{}'::jsonb,   -- free-form per category (age, pitch, profile…)
  installed_at date,
  warranty_until date,
  last_inspection_at date,
  last_service_at date,
  condition text,                   -- excellent|good|fair|poor|critical|unknown
  notes text,
  photos jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX property_assets_property_idx ON public.property_assets(property_id);
CREATE INDEX property_assets_category_idx ON public.property_assets(property_id, category);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.property_assets TO authenticated;
GRANT ALL ON public.property_assets TO service_role;

ALTER TABLE public.property_assets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated can view property_assets"
  ON public.property_assets FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated can insert property_assets"
  ON public.property_assets FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated can update property_assets"
  ON public.property_assets FOR UPDATE TO authenticated USING (true);
CREATE POLICY "Authenticated can delete property_assets"
  ON public.property_assets FOR DELETE TO authenticated USING (true);

CREATE TRIGGER property_assets_set_updated_at
  BEFORE UPDATE ON public.property_assets
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
