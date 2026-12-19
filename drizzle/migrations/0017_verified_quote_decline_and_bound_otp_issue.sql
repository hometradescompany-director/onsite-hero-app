-- Bind verification-code issuance to the customer email on file and make it
-- idempotent while a usable code exists, so a link holder cannot supersede a
-- pending approval. Require the same verified code to decline a quote.

CREATE OR REPLACE FUNCTION public.portal_issue_otp(_token uuid, _email text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
DECLARE
  v_quote quotes%ROWTYPE;
  v_customer_email text;
  v_email text := lower(btrim(coalesce(_email, '')));
  v_active public.portal_otp_challenges%ROWTYPE;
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

  -- Only the address saved on the quote's customer may request a code. The
  -- refusal never echoes the saved address.
  SELECT lower(btrim(c.email)) INTO v_customer_email
    FROM public.customers c WHERE c.id = v_quote.customer_id;
  IF v_customer_email IS NULL OR v_customer_email = '' OR v_email = ''
     OR v_customer_email IS DISTINCT FROM v_email THEN
    RAISE EXCEPTION 'Verification is not available for this email address';
  END IF;

  -- Lock order step 2: lock any active challenges for this quote.
  PERFORM 1
    FROM public.portal_otp_challenges
   WHERE quote_id = v_quote.id
     AND consumed_at IS NULL
   FOR UPDATE;

  -- A usable code already exists: keep it. Nothing is replaced or re-counted.
  SELECT * INTO v_active
    FROM public.portal_otp_challenges
   WHERE quote_id = v_quote.id
     AND email = v_email
     AND consumed_at IS NULL
     AND expires_at > now()
     AND failed_attempts < 5
     AND code_plain IS NOT NULL
   ORDER BY created_at DESC
   LIMIT 1;
  IF v_active.id IS NOT NULL THEN
    RETURN jsonb_build_object(
      'expires_in_seconds', greatest(0, floor(extract(epoch FROM (v_active.expires_at - now())))::int),
      'reused', true);
  END IF;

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

  -- Only expired or locked leftovers remain here; retire them.
  UPDATE public.portal_otp_challenges
     SET consumed_at = now(), code_plain = NULL
   WHERE quote_id = v_quote.id AND consumed_at IS NULL;

  INSERT INTO public.portal_otp_challenges(quote_id, email, code_hash, code_plain, expires_at, failed_attempts)
    VALUES (v_quote.id, v_email, v_hash, v_code, now() + interval '15 minutes', 0);

  INSERT INTO public.system_events(name, pillar, cell_kind, cell_id, payload)
    VALUES ('quote.verification_requested', 'communication', 'quote', v_quote.id::text,
            jsonb_build_object('email', v_email));

  RETURN jsonb_build_object('expires_in_seconds', 900, 'reused', false);
END $function$;

REVOKE ALL ON FUNCTION public.portal_issue_otp(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.portal_issue_otp(uuid, text) TO service_role;

-- The unverified decline path is retired: it refuses every call.
CREATE OR REPLACE FUNCTION public.portal_decline_quote(_token uuid, _reason text, _name text, _email text, _ip text, _ua text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  RAISE EXCEPTION 'Verification required to decline a quote';
END $function$;

COMMENT ON FUNCTION public.portal_decline_quote(uuid, text, text, text, text, text)
  IS 'DEPRECATED: replaced by the verified portal_decline_quote(uuid,text,text,text,text,text,text); always refuses.';

REVOKE ALL ON FUNCTION public.portal_decline_quote(uuid, text, text, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.portal_decline_quote(uuid, text, text, text, text, text) TO service_role;

CREATE OR REPLACE FUNCTION public.portal_decline_quote(_token uuid, _reason text, _name text, _email text, _otp text, _ip text, _ua text)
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
  -- Lock order step 1: quote row first (matches issue and accept).
  SELECT * INTO v_quote FROM public.quotes WHERE public_token = _token FOR UPDATE;
  IF v_quote.id IS NULL THEN RAISE EXCEPTION 'Invalid token'; END IF;
  IF v_quote.status NOT IN ('sent','viewed','changes_requested') THEN
    RAISE EXCEPTION 'Quote is locked'; END IF;

  -- Lock order step 2: latest active challenge for this quote and email.
  SELECT * INTO v_challenge
    FROM public.portal_otp_challenges
   WHERE quote_id = v_quote.id
     AND email = lower(btrim(coalesce(_email, '')))
     AND consumed_at IS NULL
     AND expires_at > now()
   ORDER BY created_at DESC
   LIMIT 1
   FOR UPDATE;

  IF v_challenge.id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'status', 'expired');
  END IF;
  IF v_challenge.failed_attempts >= 5 THEN
    RETURN jsonb_build_object('ok', false, 'status', 'code_locked');
  END IF;

  v_hash := encode(extensions.digest(coalesce(_otp, '') || '|' || _token::text, 'sha256'), 'hex');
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
  INSERT INTO public.quote_snapshots(quote_id, kind, snapshot, subtotal, gst_amount, total,
      accepted_by_name, accepted_by_email, accepted_ip, accepted_user_agent)
    VALUES (v_quote.id, 'declined', v_snapshot, v_quote.subtotal, v_quote.tax, v_quote.total,
      _name, lower(btrim(_email)), _ip, _ua)
    RETURNING id INTO v_snap_id;

  UPDATE public.quotes SET status='declined'::quote_status,
      declined_at=now(), locked_at=now(), decline_reason=_reason
    WHERE id = v_quote.id;
  INSERT INTO public.system_events(name, pillar, cell_kind, cell_id, payload)
    VALUES ('quote.declined', 'steward', 'quote', v_quote.id::text,
            jsonb_build_object('reason', _reason, 'snapshot_id', v_snap_id));
  RETURN jsonb_build_object('ok', true, 'status', 'declined', 'snapshot_id', v_snap_id);
END $function$;

REVOKE ALL ON FUNCTION public.portal_decline_quote(uuid, text, text, text, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.portal_decline_quote(uuid, text, text, text, text, text, text) TO service_role;