ALTER TABLE public.approval_requests
  ADD COLUMN IF NOT EXISTS plan_digest text,
  ADD COLUMN IF NOT EXISTS expires_at timestamptz,
  ADD COLUMN IF NOT EXISTS consumed_at timestamptz,
  ADD COLUMN IF NOT EXISTS consumed_by uuid;

COMMENT ON COLUMN public.approval_requests.plan_digest IS 'SHA-256 of the exact reviewed plan; required and immutable for github.pull_request.open.';
COMMENT ON COLUMN public.approval_requests.consumed_at IS 'Set once, only by consume_github_pr_approval().';

CREATE UNIQUE INDEX IF NOT EXISTS approval_requests_pr_digest_once
  ON public.approval_requests (plan_digest)
  WHERE permission_key = 'github.pull_request.open' AND consumed_at IS NOT NULL;

CREATE OR REPLACE FUNCTION public.guard_github_pr_approval()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE consuming boolean := coalesce(current_setting('atlas.consume_pr_approval', true), '') = 'on';
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.permission_key = 'github.pull_request.open' THEN
      IF NEW.plan_digest IS NULL OR NEW.plan_digest !~ '^[0-9a-f]{64}$' THEN RAISE EXCEPTION 'plan fingerprint required'; END IF;
      IF NEW.expires_at IS NULL OR NEW.expires_at <= now() OR NEW.expires_at > now() + interval '7 days' THEN RAISE EXCEPTION 'expiry must be within 7 days'; END IF;
      IF NEW.status <> 'pending' OR NEW.approver_id IS NOT NULL OR NEW.decided_at IS NOT NULL OR NEW.consumed_at IS NOT NULL OR NEW.consumed_by IS NOT NULL THEN RAISE EXCEPTION 'new approvals start pending'; END IF;
    ELSIF NEW.plan_digest IS NOT NULL OR NEW.consumed_at IS NOT NULL OR NEW.consumed_by IS NOT NULL THEN
      RAISE EXCEPTION 'fingerprint fields are reserved for pull-request approvals';
    END IF;
    RETURN NEW;
  END IF;

  IF OLD.permission_key <> 'github.pull_request.open' AND NEW.permission_key <> 'github.pull_request.open' THEN
    IF NEW.plan_digest IS DISTINCT FROM OLD.plan_digest OR NEW.consumed_at IS DISTINCT FROM OLD.consumed_at OR NEW.consumed_by IS DISTINCT FROM OLD.consumed_by THEN
      RAISE EXCEPTION 'fingerprint fields are reserved for pull-request approvals';
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.permission_key IS DISTINCT FROM OLD.permission_key OR NEW.plan_digest IS DISTINCT FROM OLD.plan_digest
     OR NEW.requested_by IS DISTINCT FROM OLD.requested_by OR NEW.expires_at IS DISTINCT FROM OLD.expires_at
     OR NEW.payload IS DISTINCT FROM OLD.payload OR NEW.requested_at IS DISTINCT FROM OLD.requested_at
     OR NEW.entity_type IS DISTINCT FROM OLD.entity_type OR NEW.entity_id IS DISTINCT FROM OLD.entity_id THEN
    RAISE EXCEPTION 'reviewed approval fields are immutable';
  END IF;
  IF OLD.consumed_at IS NOT NULL THEN RAISE EXCEPTION 'approval already used'; END IF;

  IF consuming THEN
    IF NEW.status IS DISTINCT FROM OLD.status OR NEW.approver_id IS DISTINCT FROM OLD.approver_id
       OR NEW.decided_at IS DISTINCT FROM OLD.decided_at OR NEW.decision_reason IS DISTINCT FROM OLD.decision_reason THEN
      RAISE EXCEPTION 'consumption cannot change the decision';
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.consumed_at IS NOT NULL OR NEW.consumed_by IS NOT NULL THEN RAISE EXCEPTION 'approvals are consumed only by the executor'; END IF;
  IF OLD.status <> 'pending' THEN RAISE EXCEPTION 'approval already decided'; END IF;
  IF NEW.status NOT IN ('approved', 'rejected') THEN RAISE EXCEPTION 'invalid decision'; END IF;
  IF OLD.expires_at <= now() THEN RAISE EXCEPTION 'approval expired'; END IF;
  IF auth.uid() IS NULL OR NEW.approver_id IS DISTINCT FROM auth.uid() THEN RAISE EXCEPTION 'approver must be the deciding user'; END IF;
  IF NEW.approver_id = OLD.requested_by THEN RAISE EXCEPTION 'requesters cannot approve their own request'; END IF;
  IF NOT (public.has_role(auth.uid(), 'owner') OR public.has_role(auth.uid(), 'admin')) THEN RAISE EXCEPTION 'owner or admin required'; END IF;
  IF public.has_role(auth.uid(), 'ai_agent') THEN RAISE EXCEPTION 'agents cannot decide approvals'; END IF;
  IF coalesce(btrim(NEW.decision_reason), '') = '' THEN RAISE EXCEPTION 'a reason is required'; END IF;
  NEW.decided_at := now();
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_guard_github_pr_approval ON public.approval_requests;
CREATE TRIGGER trg_guard_github_pr_approval BEFORE INSERT OR UPDATE ON public.approval_requests
  FOR EACH ROW EXECUTE FUNCTION public.guard_github_pr_approval();

CREATE OR REPLACE FUNCTION public.guard_github_pr_approval_delete()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF OLD.permission_key = 'github.pull_request.open' THEN RAISE EXCEPTION 'pull-request approvals are kept for audit'; END IF;
  RETURN OLD;
END $$;
DROP TRIGGER IF EXISTS trg_guard_github_pr_approval_delete ON public.approval_requests;
CREATE TRIGGER trg_guard_github_pr_approval_delete BEFORE DELETE ON public.approval_requests
  FOR EACH ROW EXECUTE FUNCTION public.guard_github_pr_approval_delete();

-- Atomic one-time use: only the requester, only the exact fingerprint, only while approved and unexpired.
CREATE OR REPLACE FUNCTION public.consume_github_pr_approval(_request_id uuid, _plan_digest text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r public.approval_requests%ROWTYPE; uid uuid := auth.uid();
BEGIN
  IF uid IS NULL THEN RETURN jsonb_build_object('ok', false, 'reason', 'not_signed_in'); END IF;
  SELECT * INTO r FROM public.approval_requests WHERE id = _request_id FOR UPDATE;
  IF NOT FOUND OR r.permission_key <> 'github.pull_request.open' OR r.requested_by <> uid THEN RETURN jsonb_build_object('ok', false, 'reason', 'not_found'); END IF;
  IF r.consumed_at IS NOT NULL THEN RETURN jsonb_build_object('ok', false, 'reason', 'already_used'); END IF;
  IF r.status <> 'approved' THEN RETURN jsonb_build_object('ok', false, 'reason', 'not_approved'); END IF;
  IF r.approver_id IS NULL OR r.approver_id = r.requested_by THEN RETURN jsonb_build_object('ok', false, 'reason', 'self_approved'); END IF;
  IF r.expires_at <= now() THEN RETURN jsonb_build_object('ok', false, 'reason', 'expired'); END IF;
  IF r.plan_digest IS DISTINCT FROM _plan_digest THEN RETURN jsonb_build_object('ok', false, 'reason', 'fingerprint_mismatch'); END IF;
  PERFORM set_config('atlas.consume_pr_approval', 'on', true);
  UPDATE public.approval_requests SET consumed_at = now(), consumed_by = uid WHERE id = _request_id;
  PERFORM set_config('atlas.consume_pr_approval', 'off', true);
  RETURN jsonb_build_object('ok', true, 'request_id', r.id, 'approver_id', r.approver_id, 'requested_by', r.requested_by,
    'plan_digest', r.plan_digest, 'expires_at', r.expires_at, 'decided_at', r.decided_at, 'requested_at', r.requested_at);
END $$;

REVOKE EXECUTE ON FUNCTION public.consume_github_pr_approval(uuid, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.consume_github_pr_approval(uuid, text) TO authenticated, service_role;
REVOKE EXECUTE ON FUNCTION public.guard_github_pr_approval() FROM public, anon, authenticated;