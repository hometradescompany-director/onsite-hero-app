
-- DOCUMENT UPLOADS
CREATE TYPE public.intake_doc_kind AS ENUM ('accepted_quote','paid_invoice','material_receipt','supplier_receipt','job_document','unknown');
CREATE TYPE public.intake_status AS ENUM ('pending','extracting','review','committed','failed','ignored');

CREATE TABLE public.document_uploads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  uploaded_by uuid REFERENCES auth.users(id),
  storage_path text NOT NULL,
  original_filename text,
  mime_type text,
  size_bytes integer,
  kind public.intake_doc_kind NOT NULL DEFAULT 'unknown',
  status public.intake_status NOT NULL DEFAULT 'pending',
  confidence numeric,
  extracted jsonb NOT NULL DEFAULT '{}'::jsonb,
  review_notes text,
  customer_id uuid,
  job_id uuid,
  quote_id uuid,
  invoice_id uuid,
  vendor_name text,
  doc_number text,
  doc_date date,
  total_amount numeric,
  gst_amount numeric,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.document_uploads TO authenticated;
GRANT ALL ON public.document_uploads TO service_role;
ALTER TABLE public.document_uploads ENABLE ROW LEVEL SECURITY;
CREATE POLICY du_staff_all ON public.document_uploads FOR ALL
  USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));
CREATE TRIGGER trg_du_updated BEFORE UPDATE ON public.document_uploads
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- MATERIAL CATALOG
CREATE TABLE public.material_catalog (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  normalized_name text NOT NULL,
  category text,
  default_unit text,
  last_unit_price numeric,
  avg_unit_price numeric,
  last_supplier text,
  last_purchased_at date,
  purchase_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (normalized_name)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.material_catalog TO authenticated;
GRANT ALL ON public.material_catalog TO service_role;
ALTER TABLE public.material_catalog ENABLE ROW LEVEL SECURITY;
CREATE POLICY mc_staff_all ON public.material_catalog FOR ALL
  USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));
CREATE TRIGGER trg_mc_updated BEFORE UPDATE ON public.material_catalog
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- RECEIPT ITEMS
CREATE TABLE public.receipt_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id uuid NOT NULL REFERENCES public.document_uploads(id) ON DELETE CASCADE,
  job_id uuid,
  catalog_id uuid REFERENCES public.material_catalog(id) ON DELETE SET NULL,
  name text NOT NULL,
  category text,
  quantity numeric NOT NULL DEFAULT 1,
  unit text,
  unit_price numeric,
  total_price numeric,
  supplier text,
  purchased_at date,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.receipt_items TO authenticated;
GRANT ALL ON public.receipt_items TO service_role;
ALTER TABLE public.receipt_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY ri_staff_all ON public.receipt_items FOR ALL
  USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));

-- JOB COSTS roll-up
CREATE TABLE public.job_costs (
  job_id uuid PRIMARY KEY,
  quoted_amount numeric NOT NULL DEFAULT 0,
  invoiced_amount numeric NOT NULL DEFAULT 0,
  materials_cost numeric NOT NULL DEFAULT 0,
  labour_cost numeric NOT NULL DEFAULT 0,
  other_cost numeric NOT NULL DEFAULT 0,
  gross_profit numeric GENERATED ALWAYS AS (
    COALESCE(invoiced_amount,0) - COALESCE(materials_cost,0) - COALESCE(labour_cost,0) - COALESCE(other_cost,0)
  ) STORED,
  notes text,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.job_costs TO authenticated;
GRANT ALL ON public.job_costs TO service_role;
ALTER TABLE public.job_costs ENABLE ROW LEVEL SECURITY;
CREATE POLICY jc_staff_all ON public.job_costs FOR ALL
  USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));
CREATE TRIGGER trg_jc_updated BEFORE UPDATE ON public.job_costs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX idx_du_status ON public.document_uploads(status);
CREATE INDEX idx_du_customer ON public.document_uploads(customer_id);
CREATE INDEX idx_du_job ON public.document_uploads(job_id);
CREATE INDEX idx_ri_doc ON public.receipt_items(document_id);
CREATE INDEX idx_ri_job ON public.receipt_items(job_id);
CREATE INDEX idx_ri_catalog ON public.receipt_items(catalog_id);
