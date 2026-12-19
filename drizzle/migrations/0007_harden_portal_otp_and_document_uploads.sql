-- 1. Add failed_attempts counter to portal_otp_challenges (additive, defaulted).
ALTER TABLE public.portal_otp_challenges
  ADD COLUMN IF NOT EXISTS failed_attempts integer NOT NULL DEFAULT 0;

-- 2. Replace portal_issue_otp: cryptographic 6-digit code via pgcrypto gen_random_bytes + per-quote issue throttle.
CREATE OR REPLACE FUNCTION public.portal_issue_otp(_token uuid, _email text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
DECLARE
  v_quote quotes%ROWTYPE;
  v_recent_count integer;
  v_bytes bytea;
  v_num bigint;
  v_code text;
  v_hash text;
BEGIN
  SELECT * INTO v_quote FROM public.quotes WHERE public_token = _token;
  IF v_quote.id IS NULL THEN RAISE EXCEPTION 'Invalid token'; END IF;
  IF v_quote.status NOT IN ('sent','viewed','changes_requested') THEN
    RAISE EXCEPTION 'Quote is not open'; END IF;

  SELECT count(*) INTO v_recent_count
    FROM public.portal_otp_challenges
   WHERE quote_id = v_quote.id
     AND created_at > now() - interval '15 minutes';
  IF v_recent_count >= 5 THEN
    RAISE EXCEPTION 'Too many verification codes requested; please wait before trying again';
  END IF;

  v_bytes := extensions.gen_random_bytes(4);
  v_num := (
    (get_byte(v_bytes, 0)::bigint << 24) |
    (get_byte(v_bytes, 1)::bigint << 16) |
    (get_byte(v_bytes, 2)::bigint << 8)  |
    get_byte(v_bytes, 3)::bigint
  ) % 1000000;
  v_code := lpad(v_num::text, 6, '0');
  v_hash := encode(extensions.digest(v_code || '|' || _token::text, 'sha256'), 'hex');

  -- Supersede any earlier unused challenge so only one code is ever relayable.
  UPDATE public.portal_otp_challenges
     SET consumed_at = now(), code_plain = NULL
   WHERE quote_id = v_quote.id AND consumed_at IS NULL;

  INSERT INTO public.portal_otp_challenges(quote_id, email, code_hash, code_plain, expires_at, failed_attempts)
    VALUES (v_quote.id, lower(_email), v_hash, v_code, now() + interval '15 minutes', 0);

  INSERT INTO public.system_events(name, pillar, cell_kind, cell_id, payload)
    VALUES ('quote.verification_requested', 'communication', 'quote', v_quote.id::text,
            jsonb_build_object('email', lower(_email)));

  -- The plaintext code is never returned to the portal caller.
  RETURN jsonb_build_object('expires_in_seconds', 900);
END $function$;

-- 3. Replace portal_accept_quote: enforce 5-attempt lockout and consume challenge on lockout or match.
CREATE OR REPLACE FUNCTION public.portal_accept_quote(_token uuid, _name text, _email text, _otp text, _ip text, _ua text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
DECLARE
  v_quote quotes%ROWTYPE;
  v_challenge public.portal_otp_challenges%ROWTYPE;
  v_hash text;
  v_snapshot jsonb;
  v_snap_id uuid;
BEGIN
  SELECT * INTO v_quote FROM public.quotes WHERE public_token = _token;
  IF v_quote.id IS NULL THEN RAISE EXCEPTION 'Invalid token'; END IF;
  IF v_quote.status NOT IN ('sent','viewed','changes_requested') THEN
    RAISE EXCEPTION 'Quote cannot be accepted (status=%)', v_quote.status; END IF;

  SELECT * INTO v_challenge
    FROM public.portal_otp_challenges
   WHERE quote_id = v_quote.id
     AND email = lower(_email)
     AND consumed_at IS NULL
     AND expires_at > now()
   ORDER BY created_at DESC
   LIMIT 1
   FOR UPDATE;

  IF v_challenge.id IS NULL THEN
    RAISE EXCEPTION 'Invalid or expired code';
  END IF;

  IF v_challenge.failed_attempts >= 5 THEN
    UPDATE public.portal_otp_challenges
       SET consumed_at = now(), code_plain = NULL
     WHERE id = v_challenge.id;
    RAISE EXCEPTION 'Too many failed attempts; request a new code';
  END IF;

  v_hash := encode(extensions.digest(_otp || '|' || _token::text, 'sha256'), 'hex');
  IF v_challenge.code_hash IS DISTINCT FROM v_hash THEN
    IF v_challenge.failed_attempts + 1 >= 5 THEN
      UPDATE public.portal_otp_challenges
         SET failed_attempts = failed_attempts + 1, consumed_at = now(), code_plain = NULL
       WHERE id = v_challenge.id;
      RAISE EXCEPTION 'Too many failed attempts; request a new code';
    ELSE
      UPDATE public.portal_otp_challenges
         SET failed_attempts = failed_attempts + 1
       WHERE id = v_challenge.id;
      RAISE EXCEPTION 'Invalid or expired code';
    END IF;
  END IF;

  UPDATE public.portal_otp_challenges
     SET consumed_at = now(), code_plain = NULL
   WHERE id = v_challenge.id;

  v_snapshot := public.portal_get_quote(_token);
  INSERT INTO public.quote_snapshots(quote_id, kind, snapshot,
      subtotal, gst_amount, total, deposit_amount,
      accepted_by_name, accepted_by_email, accepted_ip, accepted_user_agent)
    VALUES (v_quote.id, 'accepted', v_snapshot,
      v_quote.subtotal, v_quote.tax, v_quote.total, v_quote.deposit_amount,
      _name, lower(_email), _ip, _ua)
    RETURNING id INTO v_snap_id;

  UPDATE public.quotes SET status='accepted'::quote_status,
      accepted_at=now(), locked_at=now(), accepted_snapshot_id=v_snap_id
    WHERE id = v_quote.id;

  INSERT INTO public.system_events(name, pillar, cell_kind, cell_id, payload)
    VALUES ('quote.accepted', 'steward', 'quote', v_quote.id::text,
            jsonb_build_object('snapshot_id', v_snap_id, 'by', _name));
  INSERT INTO public.system_events(name, pillar, cell_kind, cell_id, payload)
    VALUES ('quote.snapshot_locked', 'steward', 'quote', v_quote.id::text,
            jsonb_build_object('snapshot_id', v_snap_id));

  RETURN jsonb_build_object('ok', true, 'snapshot_id', v_snap_id);
END $function$;

-- 4. Re-assert portal function grants.
REVOKE ALL ON FUNCTION public.portal_pending_otp(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.portal_pending_otp(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.portal_issue_otp(uuid, text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.portal_accept_quote(uuid, text, text, text, text, text) TO anon, authenticated, service_role;

-- 5. Guard document_uploads immutable fields (storage_path, uploaded_by, organisation_id).
CREATE OR REPLACE FUNCTION public.guard_document_upload_immutable_fields()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.role() = 'service_role' THEN
    RETURN NEW;
  END IF;

  IF NEW.storage_path IS DISTINCT FROM OLD.storage_path
     OR NEW.uploaded_by IS DISTINCT FROM OLD.uploaded_by
     OR NEW.organisation_id IS DISTINCT FROM OLD.organisation_id THEN
    RAISE EXCEPTION 'Forbidden: storage_path, uploaded_by, and organisation_id are immutable on document_uploads';
  END IF;

  RETURN NEW;
END $function$;

DROP TRIGGER IF EXISTS trg_document_uploads_immutable_fields ON public.document_uploads;
CREATE TRIGGER trg_document_uploads_immutable_fields
  BEFORE UPDATE ON public.document_uploads
  FOR EACH ROW EXECUTE FUNCTION public.guard_document_upload_immutable_fields();
