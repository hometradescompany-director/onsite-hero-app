
-- Extend quote_line_items with SOP fields
ALTER TABLE public.quote_line_items
  ADD COLUMN IF NOT EXISTS sop_included text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS workmanship_standards text,
  ADD COLUMN IF NOT EXISTS why_it_matters text,
  ADD COLUMN IF NOT EXISTS materials jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS optional_upgrades jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS warranty_note text,
  ADD COLUMN IF NOT EXISTS media jsonb NOT NULL DEFAULT '[]'::jsonb;

-- Quote versions: snapshots of a quote across revisions
CREATE TABLE IF NOT EXISTS public.quote_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quote_id uuid NOT NULL,
  version_number integer NOT NULL,
  change_summary text,
  snapshot jsonb NOT NULL,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (quote_id, version_number)
);
CREATE INDEX IF NOT EXISTS quote_versions_quote_id_idx ON public.quote_versions(quote_id);

ALTER TABLE public.quote_versions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "qv_staff_all" ON public.quote_versions
  FOR ALL USING (is_staff(auth.uid())) WITH CHECK (is_staff(auth.uid()));

CREATE POLICY "qv_customer_read" ON public.quote_versions
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.quotes q
      JOIN public.customers c ON c.id = q.customer_id
      WHERE q.id = quote_versions.quote_id AND c.user_id = auth.uid()
    )
  );

-- Quote actions: customer/staff events on a quote
DO $$ BEGIN
  CREATE TYPE public.quote_action_type AS ENUM (
    'accept','reject','renegotiate','request_changes','ask_question','revision_published'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS public.quote_actions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quote_id uuid NOT NULL,
  actor_id uuid,
  actor_role public.app_role NOT NULL,
  action public.quote_action_type NOT NULL,
  reason text,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS quote_actions_quote_id_idx ON public.quote_actions(quote_id);

ALTER TABLE public.quote_actions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "qa_staff_all" ON public.quote_actions
  FOR ALL USING (is_staff(auth.uid())) WITH CHECK (is_staff(auth.uid()));

CREATE POLICY "qa_customer_read" ON public.quote_actions
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.quotes q
      JOIN public.customers c ON c.id = q.customer_id
      WHERE q.id = quote_actions.quote_id AND c.user_id = auth.uid()
    )
  );

CREATE POLICY "qa_customer_insert" ON public.quote_actions
  FOR INSERT WITH CHECK (
    actor_id = auth.uid()
    AND actor_role = 'customer'::public.app_role
    AND EXISTS (
      SELECT 1 FROM public.quotes q
      JOIN public.customers c ON c.id = q.customer_id
      WHERE q.id = quote_actions.quote_id AND c.user_id = auth.uid()
    )
  );

-- Line item comments
CREATE TABLE IF NOT EXISTS public.line_item_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  line_item_id uuid NOT NULL REFERENCES public.quote_line_items(id) ON DELETE CASCADE,
  quote_id uuid NOT NULL,
  author_id uuid,
  author_role public.app_role NOT NULL,
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS lic_line_item_idx ON public.line_item_comments(line_item_id);
CREATE INDEX IF NOT EXISTS lic_quote_idx ON public.line_item_comments(quote_id);

ALTER TABLE public.line_item_comments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "lic_staff_all" ON public.line_item_comments
  FOR ALL USING (is_staff(auth.uid())) WITH CHECK (is_staff(auth.uid()));

CREATE POLICY "lic_customer_read" ON public.line_item_comments
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.quotes q
      JOIN public.customers c ON c.id = q.customer_id
      WHERE q.id = line_item_comments.quote_id AND c.user_id = auth.uid()
    )
  );

CREATE POLICY "lic_customer_insert" ON public.line_item_comments
  FOR INSERT WITH CHECK (
    author_id = auth.uid()
    AND author_role = 'customer'::public.app_role
    AND EXISTS (
      SELECT 1 FROM public.quotes q
      JOIN public.customers c ON c.id = q.customer_id
      WHERE q.id = line_item_comments.quote_id AND c.user_id = auth.uid()
    )
  );
