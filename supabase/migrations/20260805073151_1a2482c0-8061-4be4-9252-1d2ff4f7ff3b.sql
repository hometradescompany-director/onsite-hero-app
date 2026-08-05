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
  INSERT INTO public.portal_otp_challenges(quote_id, email, code_hash, expires_at)
    VALUES (v_quote.id, lower(_email), v_hash, now() + interval '15 minutes');
  -- The plaintext code is never returned to any caller; it is delivered out of band.
  RETURN jsonb_build_object('expires_in_seconds', 900);
END $function$;

DO $$
DECLARE fn text;
BEGIN
  FOREACH fn IN ARRAY ARRAY[
    'public.portal_get_quote(uuid)',
    'public.portal_update_selection(uuid,uuid,uuid,uuid)',
    'public.portal_request_changes(uuid,text,text,text)',
    'public.portal_accept_quote(uuid,text,text,text,text,text)',
    'public.portal_decline_quote(uuid,text,text,text,text,text)',
    'public.portal_issue_otp(uuid,text)',
    'public.portal_customer_get(uuid)',
    'public.portal_customer_jobs(uuid)',
    'public.portal_customer_quotes(uuid)',
    'public.portal_customer_invoices(uuid)',
    'public.portal_customer_photos(uuid)',
    'public.portal_customer_documents(uuid)',
    'public.portal_customer_record_view(uuid)'
  ] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', fn);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', fn);
  END LOOP;
END $$;