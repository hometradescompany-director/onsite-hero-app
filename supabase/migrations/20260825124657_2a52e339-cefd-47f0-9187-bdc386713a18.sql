-- Researcher access: invite-only, read-only, revocable, auditable.

CREATE OR REPLACE FUNCTION public.is_researcher(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = 'researcher'::app_role
  )
$$;
REVOKE ALL ON FUNCTION public.is_researcher(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_researcher(uuid) TO authenticated, service_role;

-- Invitations ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.researcher_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  token text NOT NULL UNIQUE,
  invited_by uuid,
  invitee_name text,
  institution text,
  note text,
  status text NOT NULL DEFAULT 'pending',
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '30 days'),
  accepted_by uuid,
  accepted_at timestamptz,
  revoked_by uuid,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS researcher_invitations_email_idx ON public.researcher_invitations (lower(email));

GRANT SELECT ON public.researcher_invitations TO authenticated;
GRANT ALL ON public.researcher_invitations TO service_role;
ALTER TABLE public.researcher_invitations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "admins read researcher invitations" ON public.researcher_invitations;
CREATE POLICY "admins read researcher invitations" ON public.researcher_invitations
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'owner'));

-- Annotations (non-canonical; never merged into Atlas state automatically)
CREATE TABLE IF NOT EXISTS public.researcher_annotations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  researcher_id uuid NOT NULL DEFAULT auth.uid(),
  target_kind text,
  target_id text,
  body text NOT NULL,
  status text NOT NULL DEFAULT 'proposed',
  reviewed_by uuid,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.researcher_annotations TO authenticated;
GRANT ALL ON public.researcher_annotations TO service_role;
ALTER TABLE public.researcher_annotations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "annotations own read" ON public.researcher_annotations;
CREATE POLICY "annotations own read" ON public.researcher_annotations
  FOR SELECT TO authenticated
  USING (researcher_id = auth.uid() OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'owner'));

DROP POLICY IF EXISTS "annotations own insert" ON public.researcher_annotations;
CREATE POLICY "annotations own insert" ON public.researcher_annotations
  FOR INSERT TO authenticated
  WITH CHECK (researcher_id = auth.uid() AND status = 'proposed');

DROP POLICY IF EXISTS "annotations admin review" ON public.researcher_annotations;
CREATE POLICY "annotations admin review" ON public.researcher_annotations
  FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'owner'))
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'owner'));

-- Read-only researcher SELECT policies on the non-PII declared architecture
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'registry_definitions','registry_provenance','registry_subscriptions',
    'dependency_map','knowledge_domains','knowledge_graph_edges',
    'research_boundaries','research_capabilities','research_claims',
    'research_claim_versions','research_evidence_links','research_missions',
    'research_model_runs','research_promotion_candidates','research_runs',
    'research_sources','research_unknowns',
    'permissions','roles','role_permissions',
    'steward_observation_kinds','steward_thresholds','steward_oath_versions'
  ] LOOP
    IF EXISTS (
      SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public' AND c.relname = t AND c.relkind = 'r'
    ) THEN
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', 'researchers read '||t, t);
      EXECUTE format(
        'CREATE POLICY %I ON public.%I FOR SELECT TO authenticated USING (public.is_researcher(auth.uid()))',
        'researchers read '||t, t);
      EXECUTE format('GRANT SELECT ON public.%I TO authenticated', t);
    END IF;
  END LOOP;
END $$;

-- Redacted feeds (payload-free events, label-free relationships)
CREATE OR REPLACE FUNCTION public.research_event_feed(_limit int DEFAULT 200, _offset int DEFAULT 0)
RETURNS TABLE(id uuid, name text, pillar text, cell_kind text, occurred_at timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT (public.is_researcher(auth.uid()) OR public.is_staff(auth.uid())) THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;
  RETURN QUERY
    SELECT e.id, e.name, e.pillar, e.cell_kind, e.occurred_at
    FROM public.system_events e
    ORDER BY e.occurred_at DESC
    LIMIT LEAST(COALESCE(_limit, 200), 500) OFFSET GREATEST(COALESCE(_offset, 0), 0);
END $$;
REVOKE ALL ON FUNCTION public.research_event_feed(int, int) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.research_event_feed(int, int) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.research_relationship_feed(_limit int DEFAULT 300)
RETURNS TABLE(from_kind text, to_kind text, relation text, strength numeric, created_at timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT (public.is_researcher(auth.uid()) OR public.is_staff(auth.uid())) THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;
  RETURN QUERY
    SELECT r.from_kind, r.to_kind, r.relation, r.strength, r.created_at
    FROM public.entity_relationships r
    ORDER BY r.created_at DESC
    LIMIT LEAST(COALESCE(_limit, 300), 1000);
END $$;
REVOKE ALL ON FUNCTION public.research_relationship_feed(int) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.research_relationship_feed(int) TO authenticated, service_role;

-- Permission catalog entries for the researcher surface
INSERT INTO public.permissions (key, module, action, description, risk_level, requires_approval)
VALUES
  ('research.read', 'research-access', 'read', 'Read-only exploration of Atlas research surfaces', 'low', false),
  ('research.annotate', 'research-access', 'annotate', 'Add non-canonical researcher annotations', 'low', false),
  ('research.invite', 'research-access', 'invite', 'Invite or revoke researcher access', 'high', false)
ON CONFLICT (key) DO NOTHING;

INSERT INTO public.role_permissions (role, permission_id, requires_approval)
SELECT 'researcher'::app_role, p.id, false FROM public.permissions p
WHERE p.key IN ('research.read','research.annotate')
ON CONFLICT (role, permission_id) DO NOTHING;

INSERT INTO public.role_permissions (role, permission_id, requires_approval)
SELECT r.role::app_role, p.id, false
FROM public.permissions p
CROSS JOIN (VALUES ('admin'),('owner')) AS r(role)
WHERE p.key = 'research.invite'
ON CONFLICT (role, permission_id) DO NOTHING;