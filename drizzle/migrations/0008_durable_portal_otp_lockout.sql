-- Durable quote OTP lockout, consistent quote->challenge lock ordering,
-- tenant-scoped pending OTP, and service_role-only execution grants.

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
  -- Lock order step 1: lock quote row to serialize issuance, supersession, and acceptance.
  SELECT * INTO v_quote FROM public.quotes WHERE public_token = _token FOR UPDATE;
  IF v_quote.id IS NULL THEN RAISE EXCEPTION 'Invalid token'; END IF;
  IF v_quote.status NOT IN ('sent','viewed','changes_requested') THEN
    RAISE EXCEPTION 'Quote is not open'; END IF;

  -- Lock order step 2: lock any active challenges for this quote before counting/superseding.
  PERFORM 1
    FROM public.portal_otp_challenges
   WHERE quote_id = v_quote.id
     AND consumed_at IS NULL
   FOR UPDATE;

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

  RETURN jsonb_build_object('expires_in_seconds', 900);
END $function$;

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
  -- Lock order step 1: lock quote row first (matches portal_issue_otp).
  SELECT * INTO v_quote FROM public.quotes WHERE public_token = _token FOR UPDATE;
  IF v_quote.id IS NULL THEN RAISE EXCEPTION 'Invalid token'; END IF;
  IF v_quote.status NOT IN ('sent','viewed','changes_requested') THEN
    RAISE EXCEPTION 'Quote cannot be accepted (status=%)', v_quote.status; END IF;

  -- Lock order step 2: lock latest active challenge for this quote and email.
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
    RETURN jsonb_build_object('ok', false, 'status', 'expired');
  END IF;

  -- Terminal lockout state: refuse without mutating or incrementing past 5.
  IF v_challenge.failed_attempts >= 5 THEN
    RETURN jsonb_build_object('ok', false, 'status', 'code_locked');
  END IF;

  v_hash := encode(extensions.digest(_otp || '|' || _token::text, 'sha256'), 'hex');
  IF v_challenge.code_hash IS DISTINCT FROM v_hash THEN
    IF v_challenge.failed_attempts + 1 >= 5 THEN
      UPDATE public.portal_otp_challenges
         SET failed_attempts = 5, consumed_at = now(), code_plain = NULL
       WHERE id = v_challenge.id;
      RETURN jsonb_build_object('ok', false, 'status', 'code_locked');
    ELSE
      UPDATE public.portal_otp_challenges
         SET failed_attempts = failed_attempts + 1
       WHERE id = v_challenge.id;
      RETURN jsonb_build_object('ok', false, 'status', 'invalid_code');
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

  RETURN jsonb_build_object('ok', true, 'status', 'accepted', 'snapshot_id', v_snap_id);
END $function$;

CREATE OR REPLACE FUNCTION public.portal_pending_otp(_quote_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_row public.portal_otp_challenges%ROWTYPE;
BEGIN
  IF auth.uid() IS NOT NULL AND NOT (
    public.is_staff(auth.uid()) AND public.quote_in_active_org(_quote_id)
  ) THEN
    RAISE EXCEPTION 'Not permitted';
  END IF;

  SELECT * INTO v_row FROM public.portal_otp_challenges
   WHERE quote_id = _quote_id
     AND consumed_at IS NULL
     AND expires_at > now()
     AND code_plain IS NOT NULL
   ORDER BY created_at DESC LIMIT 1;

  IF v_row.id IS NULL THEN RETURN jsonb_build_object('pending', false); END IF;

  RETURN jsonb_build_object(
    'pending', true,
    'code', v_row.code_plain,
    'email', v_row.email,
    'expires_at', v_row.expires_at,
    'requested_at', v_row.created_at
  );
END $function$;

-- Revoke all direct execution from PUBLIC, anon, and authenticated.
REVOKE ALL ON FUNCTION public.portal_issue_otp(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.portal_issue_otp(uuid, text) TO service_role;

REVOKE ALL ON FUNCTION public.portal_accept_quote(uuid, text, text, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.portal_accept_quote(uuid, text, text, text, text, text) TO service_role;

REVOKE ALL ON FUNCTION public.portal_pending_otp(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.portal_pending_otp(uuid) TO service_role;