-- Provider credential registry V1: references and fingerprints only.
-- Values live in Google Secret Manager under a name the database derives
-- from (provider, purpose, organisation). No value column exists.

CREATE OR REPLACE FUNCTION public.can_steward_provider_credentials(_org_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT _org_id IS NOT NULL
     AND _org_id = public.active_organisation_id(auth.uid())
     AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'owner'))
     AND EXISTS (
       SELECT 1 FROM public.organisation_memberships m
        WHERE m.user_id = auth.uid() AND m.organisation_id = _org_id
          AND m.state = 'active' AND m.role IN ('admin', 'owner')
     )
$$;
REVOKE EXECUTE ON FUNCTION public.can_steward_provider_credentials(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_steward_provider_credentials(uuid) TO authenticated, service_role;

CREATE TABLE public.provider_credential_bindings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id uuid NOT NULL REFERENCES public.organisations(id),
  provider text NOT NULL CHECK (provider IN ('openai', 'gemini')),
  credential_type text NOT NULL DEFAULT 'api_key' CHECK (credential_type IN ('api_key')),
  purpose text NOT NULL CHECK (purpose IN ('companion_chat', 'model_inference')),
  secret_ref text NOT NULL,
  fingerprint text NOT NULL CHECK (fingerprint ~ '^sha256:[0-9a-f]{16}$'),
  owner_user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'revoked', 'superseded')),
  ended_at timestamptz,
  ended_by uuid,
  superseded_by uuid REFERENCES public.provider_credential_bindings(id) DEFERRABLE INITIALLY DEFERRED,
  CONSTRAINT provider_credential_secret_ref_derived CHECK (
    secret_ref = 'atlas-cred-' || provider || '-' || replace(purpose, '_', '-') || '-' || organisation_id::text
  ),
  CONSTRAINT provider_credential_expiry_window CHECK (
    expires_at > created_at AND expires_at <= created_at + interval '366 days'
  )
);
CREATE UNIQUE INDEX provider_credential_one_active
  ON public.provider_credential_bindings (organisation_id, provider, purpose)
  WHERE status = 'active';
CREATE INDEX provider_credential_org_created
  ON public.provider_credential_bindings (organisation_id, created_at DESC);

GRANT SELECT, INSERT, UPDATE ON public.provider_credential_bindings TO authenticated;
GRANT ALL ON public.provider_credential_bindings TO service_role;
REVOKE DELETE, TRUNCATE ON public.provider_credential_bindings FROM authenticated, anon;
ALTER TABLE public.provider_credential_bindings ENABLE ROW LEVEL SECURITY;

CREATE POLICY provider_credentials_steward_read ON public.provider_credential_bindings
  FOR SELECT TO authenticated
  USING (public.can_steward_provider_credentials(organisation_id));
CREATE POLICY provider_credentials_steward_insert ON public.provider_credential_bindings
  FOR INSERT TO authenticated
  WITH CHECK (public.can_steward_provider_credentials(organisation_id) AND owner_user_id = auth.uid());
CREATE POLICY provider_credentials_steward_end ON public.provider_credential_bindings
  FOR UPDATE TO authenticated
  USING (public.can_steward_provider_credentials(organisation_id))
  WITH CHECK (public.can_steward_provider_credentials(organisation_id));

-- Insert: server clock, always starts active.
CREATE OR REPLACE FUNCTION public.provider_credential_before_insert()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.created_at := now();
  NEW.status := 'active';
  NEW.ended_at := NULL;
  NEW.ended_by := NULL;
  NEW.superseded_by := NULL;
  RETURN NEW;
END $$;

-- Update: one-way end of an active binding. Everything else is immutable.
CREATE OR REPLACE FUNCTION public.provider_credential_before_update()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF OLD.status <> 'active' THEN
    RAISE EXCEPTION 'provider credential binding % has already ended', OLD.id;
  END IF;
  IF NEW.status NOT IN ('revoked', 'superseded') THEN
    RAISE EXCEPTION 'a binding may only move from active to revoked or superseded';
  END IF;
  IF NEW.status = 'superseded' AND NEW.superseded_by IS NULL THEN
    RAISE EXCEPTION 'superseded bindings must name their successor';
  END IF;
  IF NEW.status = 'revoked' AND NEW.superseded_by IS NOT NULL THEN
    RAISE EXCEPTION 'revoked bindings have no successor';
  END IF;
  IF (NEW.id, NEW.organisation_id, NEW.provider, NEW.credential_type, NEW.purpose, NEW.secret_ref,
      NEW.fingerprint, NEW.owner_user_id, NEW.created_at, NEW.expires_at)
     IS DISTINCT FROM
     (OLD.id, OLD.organisation_id, OLD.provider, OLD.credential_type, OLD.purpose, OLD.secret_ref,
      OLD.fingerprint, OLD.owner_user_id, OLD.created_at, OLD.expires_at) THEN
    RAISE EXCEPTION 'provider credential bindings are immutable apart from ending them';
  END IF;
  NEW.ended_at := now();
  NEW.ended_by := COALESCE(auth.uid(), NEW.ended_by);
  RETURN NEW;
END $$;

-- Timeline: binding id, provider, purpose, fingerprint, expiry. Never a value.
CREATE OR REPLACE FUNCTION public.provider_credential_emit_event()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _name text;
BEGIN
  _name := CASE
    WHEN TG_OP = 'INSERT' THEN 'credential.binding.registered'
    WHEN NEW.status = 'revoked' THEN 'credential.binding.revoked'
    ELSE 'credential.binding.superseded'
  END;
  INSERT INTO public.system_events (name, pillar, cell_kind, cell_id, actor_user_id, payload, dedup_key)
  VALUES (
    _name, 'steward', 'provider_credential_binding', NEW.id::text,
    COALESCE(auth.uid(), CASE WHEN TG_OP = 'INSERT' THEN NEW.owner_user_id ELSE NEW.ended_by END),
    jsonb_build_object(
      'binding_id', NEW.id,
      'provider', NEW.provider,
      'credential_type', NEW.credential_type,
      'purpose', NEW.purpose,
      'fingerprint', NEW.fingerprint,
      'expires_at', NEW.expires_at,
      'status', NEW.status,
      'superseded_by', NEW.superseded_by
    ),
    _name || ':' || NEW.id::text
  );
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.provider_credential_emit_event() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER provider_credential_before_insert BEFORE INSERT ON public.provider_credential_bindings
  FOR EACH ROW EXECUTE FUNCTION public.provider_credential_before_insert();
CREATE TRIGGER provider_credential_before_update BEFORE UPDATE ON public.provider_credential_bindings
  FOR EACH ROW EXECUTE FUNCTION public.provider_credential_before_update();
CREATE TRIGGER provider_credential_after_write AFTER INSERT OR UPDATE ON public.provider_credential_bindings
  FOR EACH ROW EXECUTE FUNCTION public.provider_credential_emit_event();

-- Register atomically: supersede the current active binding (same tenant,
-- provider, purpose) and insert its successor. Runs as the caller, so RLS
-- and the steward check apply.
CREATE OR REPLACE FUNCTION public.register_provider_credential_binding(
  _provider text, _purpose text, _credential_type text, _fingerprint text, _expires_at timestamptz
) RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE
  _org uuid := public.active_organisation_id(auth.uid());
  _new uuid := gen_random_uuid();
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not authenticated'; END IF;
  IF NOT public.can_steward_provider_credentials(_org) THEN
    RAISE EXCEPTION 'forbidden: owner or admin of the active organisation required';
  END IF;
  UPDATE public.provider_credential_bindings
     SET status = 'superseded', superseded_by = _new
   WHERE organisation_id = _org AND provider = _provider AND purpose = _purpose AND status = 'active';
  INSERT INTO public.provider_credential_bindings
    (id, organisation_id, provider, credential_type, purpose, secret_ref, fingerprint, owner_user_id, expires_at)
  VALUES
    (_new, _org, _provider, _credential_type, _purpose,
     'atlas-cred-' || _provider || '-' || replace(_purpose, '_', '-') || '-' || _org::text,
     _fingerprint, auth.uid(), _expires_at);
  RETURN _new;
END $$;
REVOKE EXECUTE ON FUNCTION public.register_provider_credential_binding(text, text, text, text, timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.register_provider_credential_binding(text, text, text, text, timestamptz) TO authenticated, service_role;