-- Atlas Gateway — the customs gate.

CREATE TABLE public.gateway_clients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  kind text NOT NULL DEFAULT 'model',
  description text,
  owner_user_id uuid,
  status text NOT NULL DEFAULT 'active',
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.gateway_capabilities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid NOT NULL REFERENCES public.gateway_clients(id) ON DELETE CASCADE,
  verb text NOT NULL,
  subject_kind text NOT NULL,
  scope jsonb NOT NULL DEFAULT '{}'::jsonb,
  granted_by uuid,
  expires_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX gateway_capabilities_client_idx ON public.gateway_capabilities(client_id);

CREATE TABLE public.gateway_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid NOT NULL REFERENCES public.gateway_clients(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  token_prefix text NOT NULL,
  label text,
  created_by uuid,
  expires_at timestamptz,
  revoked_at timestamptz,
  last_used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX gateway_tokens_client_idx ON public.gateway_tokens(client_id);

CREATE TABLE public.gateway_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id text NOT NULL,
  client_id uuid REFERENCES public.gateway_clients(id) ON DELETE SET NULL,
  token_id uuid REFERENCES public.gateway_tokens(id) ON DELETE SET NULL,
  method text NOT NULL,
  path text NOT NULL,
  verb text,
  subject_kind text,
  allowed boolean NOT NULL DEFAULT false,
  status_code integer NOT NULL DEFAULT 200,
  refusal_reason text,
  refusal_stage text,
  duration_ms integer,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX gateway_requests_created_idx ON public.gateway_requests(created_at DESC);
CREATE INDEX gateway_requests_client_idx ON public.gateway_requests(client_id);

CREATE TABLE public.gateway_capsules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id text,
  client_id uuid REFERENCES public.gateway_clients(id) ON DELETE SET NULL,
  subject_kind text NOT NULL,
  subject_id text,
  intent text,
  item_count integer NOT NULL DEFAULT 0,
  contents jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX gateway_capsules_created_idx ON public.gateway_capsules(created_at DESC);

CREATE TABLE public.gateway_proposals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid REFERENCES public.gateway_clients(id) ON DELETE SET NULL,
  kind text NOT NULL,
  subject_kind text,
  subject_id text,
  title text NOT NULL,
  proposal jsonb NOT NULL DEFAULT '{}'::jsonb,
  evidence jsonb NOT NULL DEFAULT '[]'::jsonb,
  risk text NOT NULL DEFAULT 'medium',
  status text NOT NULL DEFAULT 'pending',
  evaluation jsonb NOT NULL DEFAULT '{}'::jsonb,
  decision_notes text,
  reviewed_by uuid,
  reviewed_at timestamptz,
  idempotency_key text UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX gateway_proposals_status_idx ON public.gateway_proposals(status, created_at DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.gateway_clients TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.gateway_capabilities TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.gateway_tokens TO authenticated;
GRANT SELECT ON public.gateway_requests TO authenticated;
GRANT SELECT ON public.gateway_capsules TO authenticated;
GRANT SELECT, UPDATE ON public.gateway_proposals TO authenticated;
GRANT ALL ON public.gateway_clients TO service_role;
GRANT ALL ON public.gateway_capabilities TO service_role;
GRANT ALL ON public.gateway_tokens TO service_role;
GRANT ALL ON public.gateway_requests TO service_role;
GRANT ALL ON public.gateway_capsules TO service_role;
GRANT ALL ON public.gateway_proposals TO service_role;

ALTER TABLE public.gateway_clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gateway_capabilities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gateway_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gateway_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gateway_capsules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gateway_proposals ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Staff can read gateway clients" ON public.gateway_clients
  FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));
CREATE POLICY "Admins manage gateway clients" ON public.gateway_clients
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'owner'))
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'owner'));

CREATE POLICY "Staff can read gateway capabilities" ON public.gateway_capabilities
  FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));
CREATE POLICY "Admins manage gateway capabilities" ON public.gateway_capabilities
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'owner'))
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'owner'));

-- Token hashes are never readable by app users; only admins see metadata rows.
CREATE POLICY "Admins read gateway tokens" ON public.gateway_tokens
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'owner'));
CREATE POLICY "Admins manage gateway tokens" ON public.gateway_tokens
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'owner'))
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'owner'));

CREATE POLICY "Staff can read gateway requests" ON public.gateway_requests
  FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));
CREATE POLICY "Staff can read gateway capsules" ON public.gateway_capsules
  FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));
CREATE POLICY "Staff can read gateway proposals" ON public.gateway_proposals
  FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));
CREATE POLICY "Admins decide gateway proposals" ON public.gateway_proposals
  FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'owner'))
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'owner'));

CREATE TRIGGER gateway_clients_updated_at BEFORE UPDATE ON public.gateway_clients
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER gateway_proposals_updated_at BEFORE UPDATE ON public.gateway_proposals
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();