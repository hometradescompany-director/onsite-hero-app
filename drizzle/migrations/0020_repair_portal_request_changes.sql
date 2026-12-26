-- entity_notes stores the text in `note_text`; the function still wrote `body`.
CREATE OR REPLACE FUNCTION public.portal_request_changes(_token uuid, _message text, _name text, _email text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_quote quotes%ROWTYPE;
BEGIN
  SELECT * INTO v_quote FROM public.quotes WHERE public_token = _token;
  IF v_quote.id IS NULL THEN RAISE EXCEPTION 'Invalid token'; END IF;
  IF v_quote.status NOT IN ('sent','viewed','changes_requested') THEN
    RAISE EXCEPTION 'Quote is locked'; END IF;

  UPDATE public.quotes SET status = 'changes_requested'::quote_status WHERE id = v_quote.id;
  INSERT INTO public.entity_notes(entity_kind, entity_id, note_type, note_text, pinned)
    VALUES ('quote', v_quote.id, 'customer_request',
            format('Change request from %s <%s>: %s', _name, _email, _message), true);
  INSERT INTO public.system_events(name, pillar, cell_kind, cell_id, payload)
    VALUES ('quote.change_requested', 'steward', 'quote', v_quote.id::text,
            jsonb_build_object('name', _name, 'email', _email));
  RETURN jsonb_build_object('ok', true);
END $function$;

REVOKE ALL ON FUNCTION public.portal_request_changes(uuid, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.portal_request_changes(uuid, text, text, text) TO service_role;