
-- ============================================================================
-- ENUMS
-- ============================================================================
CREATE TYPE public.app_role AS ENUM ('admin', 'tradie', 'customer');
CREATE TYPE public.service_category AS ENUM ('roofing','guttering','plumbing','feature_walls','carpentry','maintenance');
CREATE TYPE public.lead_stage AS ENUM ('new','contacted','quoted','won','lost');
CREATE TYPE public.quote_status AS ENUM ('draft','sent','accepted','declined','expired');
CREATE TYPE public.invoice_status AS ENUM ('draft','sent','deposit_paid','paid','overdue');
CREATE TYPE public.job_status AS ENUM ('scheduled','in_progress','on_hold','completed','cancelled');
CREATE TYPE public.portal_stage AS ENUM ('enquiry_received','inspection_scheduled','quote_sent','deposit_received','materials_ordered','work_scheduled','in_progress','completed','warranty_active');
CREATE TYPE public.photo_kind AS ENUM ('before','after','progress');
CREATE TYPE public.message_template_key AS ENUM ('deposit_request','reschedule','supplier_delay','quote_thanks','weather_delay','appointment_confirm');

-- ============================================================================
-- PROFILES & ROLES
-- ============================================================================
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT,
  phone TEXT,
  avatar_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(user_id, role)
);

-- Security definer to avoid recursive RLS on user_roles
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role public.app_role)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role
  )
$$;

CREATE OR REPLACE FUNCTION public.is_staff(_user_id UUID)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role IN ('admin','tradie')
  )
$$;

-- Auto-create profile + customer role on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, phone)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email),
    NEW.raw_user_meta_data->>'phone'
  );
  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'customer');
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============================================================================
-- DOMAIN TABLES
-- ============================================================================
CREATE TABLE public.customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL, -- portal account link
  name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  address TEXT,
  notes TEXT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ON public.customers(user_id);

CREATE TABLE public.leads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID REFERENCES public.customers(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  category public.service_category,
  stage public.lead_stage NOT NULL DEFAULT 'new',
  source TEXT,
  value_estimate NUMERIC(12,2),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.pricing_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category public.service_category NOT NULL,
  name TEXT NOT NULL,
  flat_rate NUMERIC(12,2) NOT NULL DEFAULT 0,
  whats_included TEXT,
  conditions TEXT,
  warranty TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.quotes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  number TEXT NOT NULL UNIQUE DEFAULT ('Q-' || to_char(now(), 'YYYYMMDDHH24MISS')),
  title TEXT NOT NULL,
  category public.service_category,
  status public.quote_status NOT NULL DEFAULT 'draft',
  subtotal NUMERIC(12,2) NOT NULL DEFAULT 0,
  tax NUMERIC(12,2) NOT NULL DEFAULT 0,
  total NUMERIC(12,2) NOT NULL DEFAULT 0,
  whats_included TEXT,
  conditions TEXT,
  warranty TEXT,
  valid_until DATE,
  accepted_at TIMESTAMPTZ,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ON public.quotes(customer_id);

CREATE TABLE public.quote_line_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quote_id UUID NOT NULL REFERENCES public.quotes(id) ON DELETE CASCADE,
  description TEXT NOT NULL,
  quantity NUMERIC(10,2) NOT NULL DEFAULT 1,
  unit_price NUMERIC(12,2) NOT NULL DEFAULT 0,
  amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  position INT NOT NULL DEFAULT 0
);
CREATE INDEX ON public.quote_line_items(quote_id);

CREATE TABLE public.invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  quote_id UUID REFERENCES public.quotes(id) ON DELETE SET NULL,
  number TEXT NOT NULL UNIQUE DEFAULT ('INV-' || to_char(now(), 'YYYYMMDDHH24MISS')),
  status public.invoice_status NOT NULL DEFAULT 'draft',
  subtotal NUMERIC(12,2) NOT NULL DEFAULT 0,
  tax NUMERIC(12,2) NOT NULL DEFAULT 0,
  total NUMERIC(12,2) NOT NULL DEFAULT 0,
  deposit_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  deposit_paid_at TIMESTAMPTZ,
  balance_due NUMERIC(12,2) NOT NULL DEFAULT 0,
  due_date DATE,
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ON public.invoices(customer_id);

CREATE TABLE public.jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  quote_id UUID REFERENCES public.quotes(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  category public.service_category,
  description TEXT,
  status public.job_status NOT NULL DEFAULT 'scheduled',
  portal_stage public.portal_stage NOT NULL DEFAULT 'enquiry_received',
  scheduled_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  assigned_to UUID REFERENCES auth.users(id),
  address TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ON public.jobs(customer_id);
CREATE INDEX ON public.jobs(status);

CREATE TABLE public.job_photos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id UUID NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  kind public.photo_kind NOT NULL DEFAULT 'progress',
  storage_path TEXT NOT NULL,
  caption TEXT,
  uploaded_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ON public.job_photos(job_id);

CREATE TABLE public.job_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id UUID REFERENCES public.jobs(id) ON DELETE CASCADE,
  customer_id UUID REFERENCES public.customers(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  storage_path TEXT NOT NULL,
  doc_type TEXT, -- warranty, manual, invoice, other
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.message_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key public.message_template_key NOT NULL UNIQUE,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  job_id UUID REFERENCES public.jobs(id) ON DELETE SET NULL,
  sender_id UUID REFERENCES auth.users(id),
  sender_role public.app_role NOT NULL,
  body TEXT NOT NULL,
  template_key public.message_template_key,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ON public.messages(customer_id);

CREATE TABLE public.maintenance_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  job_id UUID REFERENCES public.jobs(id) ON DELETE SET NULL,
  category public.service_category,
  title TEXT NOT NULL,
  details JSONB NOT NULL DEFAULT '{}'::jsonb, -- paint colours, tapware models, gutter profile, roof type, warranty period
  serviced_at DATE,
  warranty_until DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.inspiration_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  area TEXT, -- feature_walls, pergolas, lighting, etc.
  notes TEXT,
  storage_path TEXT,
  ai_suggestions JSONB,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.recurring_schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  category public.service_category NOT NULL,
  title TEXT NOT NULL,
  cadence_months INT NOT NULL DEFAULT 12,
  last_done DATE,
  next_due DATE,
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- updated_at trigger
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$;

CREATE TRIGGER t_profiles_updated BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER t_customers_updated BEFORE UPDATE ON public.customers FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER t_leads_updated BEFORE UPDATE ON public.leads FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER t_quotes_updated BEFORE UPDATE ON public.quotes FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER t_invoices_updated BEFORE UPDATE ON public.invoices FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER t_jobs_updated BEFORE UPDATE ON public.jobs FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- RLS
-- ============================================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pricing_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quotes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quote_line_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.job_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.job_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.message_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.maintenance_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inspiration_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recurring_schedules ENABLE ROW LEVEL SECURITY;

-- profiles: user can read/update own; staff can read all
CREATE POLICY "profiles_self_read" ON public.profiles FOR SELECT USING (auth.uid() = id OR public.is_staff(auth.uid()));
CREATE POLICY "profiles_self_update" ON public.profiles FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "profiles_staff_all" ON public.profiles FOR ALL USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));

-- user_roles: only admins manage; users can read own
CREATE POLICY "roles_self_read" ON public.user_roles FOR SELECT USING (auth.uid() = user_id OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "roles_admin_all" ON public.user_roles FOR ALL USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

-- Helper: customer_owned predicate via subquery
-- customers
CREATE POLICY "customers_staff_all" ON public.customers FOR ALL USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));
CREATE POLICY "customers_self_read" ON public.customers FOR SELECT USING (user_id = auth.uid());

-- leads (staff only)
CREATE POLICY "leads_staff_all" ON public.leads FOR ALL USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));

-- pricing_templates: staff manage, everyone authenticated can read
CREATE POLICY "pricing_read" ON public.pricing_templates FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "pricing_staff_write" ON public.pricing_templates FOR ALL USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));

-- quotes
CREATE POLICY "quotes_staff_all" ON public.quotes FOR ALL USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));
CREATE POLICY "quotes_customer_read" ON public.quotes FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.customers c WHERE c.id = quotes.customer_id AND c.user_id = auth.uid())
);
CREATE POLICY "quotes_customer_accept" ON public.quotes FOR UPDATE USING (
  EXISTS (SELECT 1 FROM public.customers c WHERE c.id = quotes.customer_id AND c.user_id = auth.uid())
);

-- quote_line_items
CREATE POLICY "qli_staff_all" ON public.quote_line_items FOR ALL USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));
CREATE POLICY "qli_customer_read" ON public.quote_line_items FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.quotes q JOIN public.customers c ON c.id=q.customer_id WHERE q.id=quote_line_items.quote_id AND c.user_id=auth.uid())
);

-- invoices
CREATE POLICY "invoices_staff_all" ON public.invoices FOR ALL USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));
CREATE POLICY "invoices_customer_read" ON public.invoices FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.customers c WHERE c.id=invoices.customer_id AND c.user_id=auth.uid())
);

-- jobs
CREATE POLICY "jobs_staff_all" ON public.jobs FOR ALL USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));
CREATE POLICY "jobs_customer_read" ON public.jobs FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.customers c WHERE c.id=jobs.customer_id AND c.user_id=auth.uid())
);

-- job_photos
CREATE POLICY "photos_staff_all" ON public.job_photos FOR ALL USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));
CREATE POLICY "photos_customer_read" ON public.job_photos FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.jobs j JOIN public.customers c ON c.id=j.customer_id WHERE j.id=job_photos.job_id AND c.user_id=auth.uid())
);

-- job_documents
CREATE POLICY "docs_staff_all" ON public.job_documents FOR ALL USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));
CREATE POLICY "docs_customer_read" ON public.job_documents FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.customers c WHERE c.id=job_documents.customer_id AND c.user_id=auth.uid())
);

-- message_templates: staff write, all auth read
CREATE POLICY "mt_read" ON public.message_templates FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "mt_staff_write" ON public.message_templates FOR ALL USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));

-- messages
CREATE POLICY "msg_staff_all" ON public.messages FOR ALL USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));
CREATE POLICY "msg_customer_read" ON public.messages FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.customers c WHERE c.id=messages.customer_id AND c.user_id=auth.uid())
);
CREATE POLICY "msg_customer_insert" ON public.messages FOR INSERT WITH CHECK (
  sender_id = auth.uid()
  AND sender_role = 'customer'
  AND EXISTS (SELECT 1 FROM public.customers c WHERE c.id=messages.customer_id AND c.user_id=auth.uid())
);

-- maintenance_records
CREATE POLICY "mr_staff_all" ON public.maintenance_records FOR ALL USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));
CREATE POLICY "mr_customer_read" ON public.maintenance_records FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.customers c WHERE c.id=maintenance_records.customer_id AND c.user_id=auth.uid())
);

-- inspiration_requests
CREATE POLICY "ir_staff_all" ON public.inspiration_requests FOR ALL USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));
CREATE POLICY "ir_customer_read" ON public.inspiration_requests FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.customers c WHERE c.id=inspiration_requests.customer_id AND c.user_id=auth.uid())
);
CREATE POLICY "ir_customer_insert" ON public.inspiration_requests FOR INSERT WITH CHECK (
  EXISTS (SELECT 1 FROM public.customers c WHERE c.id=inspiration_requests.customer_id AND c.user_id=auth.uid())
);

-- recurring_schedules (staff only)
CREATE POLICY "rs_staff_all" ON public.recurring_schedules FOR ALL USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));
CREATE POLICY "rs_customer_read" ON public.recurring_schedules FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.customers c WHERE c.id=recurring_schedules.customer_id AND c.user_id=auth.uid())
);

-- ============================================================================
-- STORAGE BUCKETS
-- ============================================================================
INSERT INTO storage.buckets (id, name, public) VALUES
  ('job-photos','job-photos',true),
  ('job-documents','job-documents',false),
  ('inspiration-uploads','inspiration-uploads',false),
  ('avatars','avatars',true)
ON CONFLICT (id) DO NOTHING;

-- job-photos policies
CREATE POLICY "jp_read_public" ON storage.objects FOR SELECT USING (bucket_id = 'job-photos');
CREATE POLICY "jp_staff_write" ON storage.objects FOR INSERT WITH CHECK (bucket_id='job-photos' AND public.is_staff(auth.uid()));
CREATE POLICY "jp_staff_update" ON storage.objects FOR UPDATE USING (bucket_id='job-photos' AND public.is_staff(auth.uid()));
CREATE POLICY "jp_staff_delete" ON storage.objects FOR DELETE USING (bucket_id='job-photos' AND public.is_staff(auth.uid()));

-- job-documents (private; customer can read own folder = customer_id)
CREATE POLICY "jd_staff_all" ON storage.objects FOR ALL USING (bucket_id='job-documents' AND public.is_staff(auth.uid())) WITH CHECK (bucket_id='job-documents' AND public.is_staff(auth.uid()));
CREATE POLICY "jd_customer_read" ON storage.objects FOR SELECT USING (
  bucket_id='job-documents'
  AND EXISTS (SELECT 1 FROM public.customers c WHERE c.user_id=auth.uid() AND (storage.foldername(name))[1] = c.id::text)
);

-- inspiration-uploads (customer writes own folder)
CREATE POLICY "iu_staff_all" ON storage.objects FOR ALL USING (bucket_id='inspiration-uploads' AND public.is_staff(auth.uid())) WITH CHECK (bucket_id='inspiration-uploads' AND public.is_staff(auth.uid()));
CREATE POLICY "iu_customer_rw" ON storage.objects FOR ALL USING (
  bucket_id='inspiration-uploads'
  AND EXISTS (SELECT 1 FROM public.customers c WHERE c.user_id=auth.uid() AND (storage.foldername(name))[1] = c.id::text)
) WITH CHECK (
  bucket_id='inspiration-uploads'
  AND EXISTS (SELECT 1 FROM public.customers c WHERE c.user_id=auth.uid() AND (storage.foldername(name))[1] = c.id::text)
);

-- avatars (user folder = auth.uid())
CREATE POLICY "av_read" ON storage.objects FOR SELECT USING (bucket_id='avatars');
CREATE POLICY "av_self_write" ON storage.objects FOR INSERT WITH CHECK (bucket_id='avatars' AND auth.uid()::text = (storage.foldername(name))[1]);
CREATE POLICY "av_self_update" ON storage.objects FOR UPDATE USING (bucket_id='avatars' AND auth.uid()::text = (storage.foldername(name))[1]);

-- ============================================================================
-- SEED: pricing templates
-- ============================================================================
INSERT INTO public.pricing_templates (category, name, flat_rate, whats_included, conditions, warranty) VALUES
('roofing','Roof inspection & report', 280, 'Full roof inspection, photo report, 30-day repair quote validity', 'Single-storey homes; pitched roofs only; weather-dependent', '12-month workmanship on any repairs carried out'),
('roofing','Ridge cap re-bedding (per metre)', 95, 'Remove old bedding, re-bed with flexible pointing, colour matched', 'Existing tiles in serviceable condition', '5-year workmanship, 10-year materials'),
('guttering','Gutter clean & flush (single storey)', 320, 'Full gutter clean, downpipe flush, debris removal & disposal', 'Safe roof access required', '6-month no-blockage guarantee'),
('guttering','Gutter replacement (per metre)', 78, 'Colorbond gutters, brackets, downpipes, removal of old', 'Standard fascia condition', '15-year manufacturer warranty'),
('plumbing','Hot water service swap (electric)', 1850, 'Supply & install 250L electric HWS, removal of old, council compliance', 'Like-for-like replacement', '7-year tank, 12-month installation'),
('plumbing','Tap re-washer (per tap)', 110, 'Disassemble, replace washer & seat, test', 'Standard quarter-turn or compression taps', '12 months on workmanship'),
('feature_walls','Feature wall install (panelled, up to 6m²)', 1450, 'Design consult, supply panelling, install, paint, finishings', 'Internal walls; clean substrate', '5-year workmanship'),
('feature_walls','Acoustic timber panel (per m²)', 220, 'Premium slatted acoustic panels, hidden fix, level finish', 'Flat wall surface required', '10-year materials, 5-year workmanship'),
('carpentry','Internal door hang & furniture', 380, 'Door, hinges, handle, latch, paint touch-up', 'Existing frame in good condition', '12 months on workmanship'),
('carpentry','Deck board replacement (per m²)', 240, 'Merbau or treated pine, fixings, oil finish', 'Existing structure sound', '5-year workmanship'),
('maintenance','Quarterly home maintenance visit', 480, 'Gutter check, tap check, door adjust, smoke alarm test, photo report', 'Existing customers only; access required', 'Workmanship covered for visit duration'),
('maintenance','Storm damage callout', 220, 'Same-day inspection, tarp & make-safe, photo report for insurer', 'Within 30km of depot', 'Make-safe only; permanent repairs quoted separately');

-- SEED: message templates
INSERT INTO public.message_templates (key, title, body) VALUES
('deposit_request','Deposit request','Hi {{customer_name}}, your quote {{quote_number}} is ready to start. To lock in your booking we ask for a {{deposit_amount}} deposit. You can pay via the link in your portal. Thanks — Home Trades Co.'),
('reschedule','Reschedule appointment','Hi {{customer_name}}, we need to reschedule your {{service}} from {{old_date}} to {{new_date}}. Apologies for any inconvenience. Reply YES to confirm.'),
('supplier_delay','Supplier delay','Hi {{customer_name}}, our supplier has advised a short delay on materials for your {{service}}. New ETA is {{new_date}}. We''ll keep you posted.'),
('quote_thanks','Quote acceptance thank you','Thanks for accepting quote {{quote_number}}, {{customer_name}}! We''ll be in touch shortly to schedule. Your portal will show every step.'),
('weather_delay','Weather delay','Hi {{customer_name}}, weather isn''t playing ball today so we''re postponing your {{service}}. New tentative date: {{new_date}}.'),
('appointment_confirm','Appointment confirmation','Hi {{customer_name}}, just confirming {{service}} on {{date}} at {{time}}. Reply YES to confirm or call us to change.');
