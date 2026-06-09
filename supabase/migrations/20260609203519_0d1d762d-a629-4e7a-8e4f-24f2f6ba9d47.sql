
-- Step 3 (DB side): introduce a single `suppliers` source-of-truth table and
-- add nullable supplier_id FKs to the existing intake tables. Existing text
-- columns are kept for backward compatibility and gradual backfill.

CREATE TABLE IF NOT EXISTS public.suppliers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  normalized_name text NOT NULL UNIQUE,
  category text,
  account_number text,
  website text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.suppliers TO authenticated;
GRANT ALL ON public.suppliers TO service_role;

ALTER TABLE public.suppliers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Staff can manage suppliers"
  ON public.suppliers
  FOR ALL
  TO authenticated
  USING (public.is_staff(auth.uid()))
  WITH CHECK (public.is_staff(auth.uid()));

CREATE TRIGGER trg_suppliers_updated_at
  BEFORE UPDATE ON public.suppliers
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Add supplier_id FKs (nullable, keep existing text columns for backfill).
ALTER TABLE public.receipt_items
  ADD COLUMN IF NOT EXISTS supplier_id uuid REFERENCES public.suppliers(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_receipt_items_supplier_id ON public.receipt_items(supplier_id);

ALTER TABLE public.material_catalog
  ADD COLUMN IF NOT EXISTS last_supplier_id uuid REFERENCES public.suppliers(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_material_catalog_last_supplier_id ON public.material_catalog(last_supplier_id);

ALTER TABLE public.document_uploads
  ADD COLUMN IF NOT EXISTS supplier_id uuid REFERENCES public.suppliers(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_document_uploads_supplier_id ON public.document_uploads(supplier_id);
