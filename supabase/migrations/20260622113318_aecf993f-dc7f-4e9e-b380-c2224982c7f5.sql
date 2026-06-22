
-- =========================================================
-- BRANCH 10: PROPERTY CELL
-- =========================================================

-- Address normalization helper (immutable so it can be used in generated columns / unique indexes)
CREATE OR REPLACE FUNCTION public.normalize_address(addr TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT lower(regexp_replace(coalesce(addr,''), '[^a-zA-Z0-9]+', '', 'g'))
$$;

-- ---------------------------------------------------------
-- properties
-- ---------------------------------------------------------
CREATE TABLE public.properties (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  address_line1 TEXT NOT NULL,
  address_line2 TEXT,
  suburb TEXT,
  state TEXT,
  postcode TEXT,
  country TEXT DEFAULT 'AU',
  latitude NUMERIC(9,6),
  longitude NUMERIC(9,6),
  property_type TEXT,
  construction_year INT,
  storeys INT,
  roof_type TEXT,
  wall_type TEXT,
  ownership_status TEXT,
  notes TEXT,
  address_hash TEXT GENERATED ALWAYS AS (
    public.normalize_address(address_line1 || coalesce(suburb,'') || coalesce(postcode,''))
  ) STORED,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX properties_address_hash_uniq ON public.properties(address_hash);
CREATE INDEX properties_suburb_idx ON public.properties(suburb);
CREATE INDEX properties_postcode_idx ON public.properties(postcode);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.properties TO authenticated;
GRANT ALL ON public.properties TO service_role;

ALTER TABLE public.properties ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated can view properties"
  ON public.properties FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated can insert properties"
  ON public.properties FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated can update properties"
  ON public.properties FOR UPDATE TO authenticated USING (true);
CREATE POLICY "Authenticated can delete properties"
  ON public.properties FOR DELETE TO authenticated USING (true);

CREATE TRIGGER properties_set_updated_at
  BEFORE UPDATE ON public.properties
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ---------------------------------------------------------
-- customer_properties (M:N with role + history)
-- ---------------------------------------------------------
CREATE TABLE public.customer_properties (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  property_id UUID NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'owner', -- owner | previous_owner | tenant | property_manager
  is_primary BOOLEAN NOT NULL DEFAULT false,
  valid_from TIMESTAMPTZ DEFAULT now(),
  valid_to TIMESTAMPTZ,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX customer_properties_unique_active
  ON public.customer_properties(customer_id, property_id, role)
  WHERE valid_to IS NULL;
CREATE INDEX customer_properties_property_idx ON public.customer_properties(property_id);
CREATE INDEX customer_properties_customer_idx ON public.customer_properties(customer_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.customer_properties TO authenticated;
GRANT ALL ON public.customer_properties TO service_role;

ALTER TABLE public.customer_properties ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated can view customer_properties"
  ON public.customer_properties FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated can insert customer_properties"
  ON public.customer_properties FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated can update customer_properties"
  ON public.customer_properties FOR UPDATE TO authenticated USING (true);
CREATE POLICY "Authenticated can delete customer_properties"
  ON public.customer_properties FOR DELETE TO authenticated USING (true);

CREATE TRIGGER customer_properties_set_updated_at
  BEFORE UPDATE ON public.customer_properties
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ---------------------------------------------------------
-- property_components (health engine scaffold)
-- ---------------------------------------------------------
CREATE TABLE public.property_components (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id UUID NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
  component TEXT NOT NULL, -- roof | gutters | downpipes | decks | exterior_paint | windows | doors | plumbing | drainage | electrical | hvac
  condition TEXT,          -- excellent | good | fair | poor | critical | unknown
  risk_level TEXT,         -- low | medium | high | critical | unknown
  last_inspection_at TIMESTAMPTZ,
  last_service_at TIMESTAMPTZ,
  notes TEXT,
  photos JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (property_id, component)
);

CREATE INDEX property_components_property_idx ON public.property_components(property_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.property_components TO authenticated;
GRANT ALL ON public.property_components TO service_role;

ALTER TABLE public.property_components ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated can view property_components"
  ON public.property_components FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated can insert property_components"
  ON public.property_components FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated can update property_components"
  ON public.property_components FOR UPDATE TO authenticated USING (true);
CREATE POLICY "Authenticated can delete property_components"
  ON public.property_components FOR DELETE TO authenticated USING (true);

CREATE TRIGGER property_components_set_updated_at
  BEFORE UPDATE ON public.property_components
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ---------------------------------------------------------
-- Foreign keys on existing entities
-- ---------------------------------------------------------
ALTER TABLE public.jobs              ADD COLUMN IF NOT EXISTS property_id UUID REFERENCES public.properties(id) ON DELETE SET NULL;
ALTER TABLE public.quotes            ADD COLUMN IF NOT EXISTS property_id UUID REFERENCES public.properties(id) ON DELETE SET NULL;
ALTER TABLE public.invoices          ADD COLUMN IF NOT EXISTS property_id UUID REFERENCES public.properties(id) ON DELETE SET NULL;
ALTER TABLE public.leads             ADD COLUMN IF NOT EXISTS property_id UUID REFERENCES public.properties(id) ON DELETE SET NULL;
ALTER TABLE public.document_uploads  ADD COLUMN IF NOT EXISTS property_id UUID REFERENCES public.properties(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS jobs_property_idx             ON public.jobs(property_id);
CREATE INDEX IF NOT EXISTS quotes_property_idx           ON public.quotes(property_id);
CREATE INDEX IF NOT EXISTS invoices_property_idx         ON public.invoices(property_id);
CREATE INDEX IF NOT EXISTS leads_property_idx            ON public.leads(property_id);
CREATE INDEX IF NOT EXISTS document_uploads_property_idx ON public.document_uploads(property_id);

-- ---------------------------------------------------------
-- Helper: resolve_or_create_property
-- ---------------------------------------------------------
CREATE OR REPLACE FUNCTION public.resolve_or_create_property(
  _address_line1 TEXT,
  _suburb TEXT DEFAULT NULL,
  _state TEXT DEFAULT NULL,
  _postcode TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _hash TEXT;
  _id UUID;
BEGIN
  IF _address_line1 IS NULL OR length(trim(_address_line1)) = 0 THEN
    RETURN NULL;
  END IF;
  _hash := public.normalize_address(_address_line1 || coalesce(_suburb,'') || coalesce(_postcode,''));
  SELECT id INTO _id FROM public.properties WHERE address_hash = _hash LIMIT 1;
  IF _id IS NOT NULL THEN
    RETURN _id;
  END IF;
  INSERT INTO public.properties (address_line1, suburb, state, postcode)
  VALUES (_address_line1, _suburb, _state, _postcode)
  RETURNING id INTO _id;
  RETURN _id;
END;
$$;
