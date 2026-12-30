-- Synthetic isolated PostgreSQL fixture, not production data.
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN BYPASSRLS;
CREATE SCHEMA auth;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.role',true),'') $$;
GRANT USAGE ON SCHEMA auth TO anon, authenticated, service_role;
CREATE FUNCTION public.is_staff(uuid) RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT $1 = '11111111-1111-1111-1111-111111111111'::uuid $$;
CREATE FUNCTION public.in_active_org(uuid) RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT $1 = '22222222-2222-2222-2222-222222222222'::uuid $$;
CREATE TYPE public.intake_status AS ENUM('pending','extracting','review','committed','failed','ignored');
CREATE TABLE public.document_uploads (
 id uuid PRIMARY KEY, uploaded_by uuid, organisation_id uuid, storage_path text NOT NULL,
 status public.intake_status NOT NULL, review_notes text, extracted jsonb NOT NULL DEFAULT '{}',
 customer_id uuid, job_id uuid, quote_id uuid, invoice_id uuid, supplier_id uuid, property_id uuid,
 updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.document_uploads ENABLE ROW LEVEL SECURITY;
CREATE POLICY document_uploads_org_staff_all ON public.document_uploads FOR ALL TO authenticated
 USING (public.is_staff(auth.uid()) AND public.in_active_org(organisation_id))
 WITH CHECK (public.is_staff(auth.uid()) AND public.in_active_org(organisation_id));
GRANT ALL ON public.document_uploads TO authenticated,service_role;
INSERT INTO public.document_uploads(id,organisation_id,storage_path,status,review_notes) VALUES
 ('33333333-3333-3333-3333-333333333333','22222222-2222-2222-2222-222222222222','fixture','review','original'),
 ('44444444-4444-4444-4444-444444444444','22222222-2222-2222-2222-222222222222','fixture','review',null),
 ('55555555-5555-5555-5555-555555555555','22222222-2222-2222-2222-222222222222','fixture','committed',null);
