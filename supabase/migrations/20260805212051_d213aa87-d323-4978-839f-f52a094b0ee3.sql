-- Staff-relayed verification codes for the customer quote portal.
--
-- The plaintext code is NEVER returned to the portal (that leak was closed
-- deliberately). It is stored briefly for staff only, so the team can relay it
-- to the customer by phone until automated email delivery is configured.

ALTER TABLE public.portal_otp_challenges
  ADD COLUMN IF NOT EXISTS code_plain text;

COMMENT ON COLUMN public.portal_otp_challenges.code_plain IS
  'Short-lived staff-relay copy of the code. Cleared on consumption; only readable via portal_pending_otp() by staff while unused and unexpired.';

CREATE OR REPLACE FUNCTION public.portal_issue_otp(_token uuid, _email text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_quote quotes%ROWTYPE; v_code text; v_hash text;
BEGIN
  SELECT * INTO v_quote FROM public.quotes WHERE public_token = _token;
  IF v_quote.id IS NULL THEN RAISE EXCEPTION 'Invalid token'; END IF;
  IF v_quote.status NOT IN ('sent','viewed','changes_requested') THEN
    RAISE EXCEPTION 'Quote is not open'; END IF;

  v_code := lpad((floor(random()*1000000))::int::text, 6, '0');
  v_hash := encode(digest(v_code || '|' || _token::text, 'sha256'), 'hex');

  -- Supersede any earlier unused challenge so only one code is ever relayable.
  UPDATE public.portal_otp_challenges
     SET consumed_at = now(), code_plain = NULL
   WHERE quote_id = v_quote.id AND consumed_at IS NULL;

  INSERT INTO public.portal_otp_challenges(quote_id, email, code_hash, code_plain, expires_at)
    VALUES (v_quote.id, lower(_email), v_hash, v_code, now() + interval '15 minutes');

  INSERT INTO public.system_events(name, pillar, cell_kind, cell_id, payload)
    VALUES ('quote.verification_requested', 'communication', 'quote', v_quote.id::text,
            jsonb_build_object('email', lower(_email)));

  -- The plaintext code is never returned to the portal caller.
  RETURN jsonb_build_object('expires_in_seconds', 900);
END $function$;

CREATE OR REPLACE FUNCTION public.portal_accept_quote(_token uuid, _name text, _email text, _otp text, _ip text, _ua text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_quote quotes%ROWTYPE; v_hash text; v_challenge_id uuid;
        v_snapshot jsonb; v_snap_id uuid;
BEGIN
  SELECT * INTO v_quote FROM public.quotes WHERE public_token = _token;
  IF v_quote.id IS NULL THEN RAISE EXCEPTION 'Invalid token'; END IF;
  IF v_quote.status NOT IN ('sent','viewed','changes_requested') THEN
    RAISE EXCEPTION 'Quote cannot be accepted (status=%)', v_quote.status; END IF;

  v_hash := encode(digest(_otp || '|' || _token::text, 'sha256'), 'hex');
  SELECT id INTO v_challenge_id FROM public.portal_otp_challenges
    WHERE quote_id = v_quote.id AND email = lower(_email)
      AND code_hash = v_hash AND consumed_at IS NULL AND expires_at > now()
    ORDER BY created_at DESC LIMIT 1;
  IF v_challenge_id IS NULL THEN RAISE EXCEPTION 'Invalid or expired code'; END IF;
  UPDATE public.portal_otp_challenges
     SET consumed_at = now(), code_plain = NULL
   WHERE id = v_challenge_id;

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

-- Staff-only read of the pending code, so the team can relay it by phone.
CREATE OR REPLACE FUNCTION public.portal_pending_otp(_quote_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_row public.portal_otp_challenges%ROWTYPE;
BEGIN
  IF NOT public.is_staff(auth.uid()) THEN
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

REVOKE ALL ON FUNCTION public.portal_pending_otp(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.portal_pending_otp(uuid) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.portal_issue_otp(uuid,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.portal_issue_otp(uuid,text) TO service_role;
REVOKE ALL ON FUNCTION public.portal_accept_quote(uuid,text,text,text,text,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.portal_accept_quote(uuid,text,text,text,text,text) TO service_role;