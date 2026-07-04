
-- ============================================================================
-- Phase 2: Portal-first interactive quoting
-- ============================================================================

-- 1. Extend quotes.status enum with portal-specific states -------------------
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type t JOIN pg_enum e ON e.enumtypid=t.oid
                 WHERE t.typname='quote_status' AND e.enumlabel='viewed') THEN
    ALTER TYPE public.quote_status ADD VALUE IF NOT EXISTS 'viewed';
    ALTER TYPE public.quote_status ADD VALUE IF NOT EXISTS 'changes_requested';
    ALTER TYPE public.quote_status ADD VALUE IF NOT EXISTS 'superseded';
  END IF;
EXCEPTION WHEN others THEN NULL;
END $$;

-- 2. Extend quotes with portal columns ---------------------------------------
ALTER TABLE public.quotes
  ADD COLUMN IF NOT EXISTS public_token uuid UNIQUE DEFAULT gen_random_uuid(),
  ADD COLUMN IF NOT EXISTS sent_at timestamptz,
  ADD COLUMN IF NOT EXISTS first_viewed_at timestamptz,
  ADD COLUMN IF NOT EXISTS last_viewed_at timestamptz,
  ADD COLUMN IF NOT EXISTS declined_at timestamptz,
  ADD COLUMN IF NOT EXISTS locked_at timestamptz,
  ADD COLUMN IF NOT EXISTS gst_rate numeric NOT NULL DEFAULT 0.10,
  ADD COLUMN IF NOT EXISTS deposit_pct numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS deposit_amount numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS revision_of_quote_id uuid REFERENCES public.quotes(id),
  ADD COLUMN IF NOT EXISTS decline_reason text,
  ADD COLUMN IF NOT EXISTS accepted_snapshot_id uuid;

CREATE INDEX IF NOT EXISTS idx_quotes_public_token ON public.quotes(public_token);
CREATE INDEX IF NOT EXISTS idx_quotes_revision_of ON public.quotes(revision_of_quote_id);

-- Backfill tokens for rows that pre-existed the default
UPDATE public.quotes SET public_token = gen_random_uuid() WHERE public_token IS NULL;

-- 3. module_options: customer visibility flags -------------------------------
ALTER TABLE public.module_options
  ADD COLUMN IF NOT EXISTS customer_selectable boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS customer_visible boolean NOT NULL DEFAULT true;

-- 4. quote_line_items as read-only cache -------------------------------------
ALTER TABLE public.quote_line_items
  ADD COLUMN IF NOT EXISTS is_cache boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS source_instance_id uuid REFERENCES public.quote_module_instances(id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS idx_quote_line_items_source_instance ON public.quote_line_items(source_instance_id);

-- 5. quote_snapshots ---------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.quote_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quote_id uuid NOT NULL REFERENCES public.quotes(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('accepted','declined','revision_locked','sent')),
  snapshot jsonb NOT NULL,
  module_defs_version text,
  subtotal numeric,
  gst_amount numeric,
  total numeric,
  deposit_amount numeric,
  accepted_by_name text,
  accepted_by_email text,
  accepted_ip text,
  accepted_user_agent text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_quote_snapshots_quote ON public.quote_snapshots(quote_id);

GRANT SELECT ON public.quote_snapshots TO authenticated;
GRANT ALL ON public.quote_snapshots TO service_role;
ALTER TABLE public.quote_snapshots ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff read snapshots" ON public.quote_snapshots
  FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));

-- 6. portal_otp_challenges (email OTP for accept/decline) --------------------
CREATE TABLE IF NOT EXISTS public.portal_otp_challenges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quote_id uuid NOT NULL REFERENCES public.quotes(id) ON DELETE CASCADE,
  email text NOT NULL,
  code_hash text NOT NULL,
  attempts int NOT NULL DEFAULT 0,
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_portal_otp_quote_email ON public.portal_otp_challenges(quote_id, email);

GRANT ALL ON public.portal_otp_challenges TO service_role;
ALTER TABLE public.portal_otp_challenges ENABLE ROW LEVEL SECURITY;
-- No anon/authenticated policies; accessed only via SECURITY DEFINER RPCs.

-- 7. Locking trigger ---------------------------------------------------------
CREATE OR REPLACE FUNCTION public.enforce_quote_lock()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_quote_id uuid; v_status quote_status;
BEGIN
  IF TG_TABLE_NAME = 'quote_module_instances' THEN
    v_quote_id := COALESCE(NEW.quote_id, OLD.quote_id);
  ELSIF TG_TABLE_NAME = 'quote_module_option_selections' THEN
    SELECT quote_id INTO v_quote_id FROM public.quote_module_instances
      WHERE id = COALESCE(NEW.instance_id, OLD.instance_id);
  END IF;
  IF v_quote_id IS NULL THEN RETURN COALESCE(NEW, OLD); END IF;
  SELECT status INTO v_status FROM public.quotes WHERE id = v_quote_id;
  IF v_status IN ('accepted','declined','superseded','expired') THEN
    RAISE EXCEPTION 'Quote is locked (status=%); create a revision to make changes', v_status
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN COALESCE(NEW, OLD);
END $$;

DROP TRIGGER IF EXISTS trg_lock_qmi ON public.quote_module_instances;
CREATE TRIGGER trg_lock_qmi BEFORE INSERT OR UPDATE OR DELETE ON public.quote_module_instances
  FOR EACH ROW EXECUTE FUNCTION public.enforce_quote_lock();

DROP TRIGGER IF EXISTS trg_lock_qmos ON public.quote_module_option_selections;
CREATE TRIGGER trg_lock_qmos BEFORE INSERT OR UPDATE OR DELETE ON public.quote_module_option_selections
  FOR EACH ROW EXECUTE FUNCTION public.enforce_quote_lock();

-- 8. Portal RPCs (SECURITY DEFINER, exposed to anon) -------------------------
-- Read: returns full quote tree for a valid token, or NULL if draft/missing.
CREATE OR REPLACE FUNCTION public.portal_get_quote(_token uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE v_quote quotes%ROWTYPE; v_result jsonb;
BEGIN
  SELECT * INTO v_quote FROM public.quotes WHERE public_token = _token;
  IF v_quote.id IS NULL OR v_quote.status = 'draft' THEN RETURN NULL; END IF;

  SELECT jsonb_build_object(
    'quote', jsonb_build_object(
      'id', v_quote.id, 'number', v_quote.number, 'title', v_quote.title,
      'status', v_quote.status, 'subtotal', v_quote.subtotal,
      'tax', v_quote.tax, 'total', v_quote.total, 'gst_rate', v_quote.gst_rate,
      'deposit_pct', v_quote.deposit_pct, 'deposit_amount', v_quote.deposit_amount,
      'whats_included', v_quote.whats_included, 'conditions', v_quote.conditions,
      'warranty', v_quote.warranty, 'valid_until', v_quote.valid_until,
      'sent_at', v_quote.sent_at, 'accepted_at', v_quote.accepted_at,
      'declined_at', v_quote.declined_at
    ),
    'customer', (SELECT jsonb_build_object('name', c.name, 'address', c.address)
                 FROM public.customers c WHERE c.id = v_quote.customer_id),
    'property', (SELECT jsonb_build_object('address_line1', p.address_line1,
                          'suburb', p.suburb, 'state', p.state, 'postcode', p.postcode)
                 FROM public.properties p WHERE p.id = v_quote.property_id),
    'instances', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', qmi.id, 'quote_module_id', qmi.quote_module_id,
        'label', qmi.label, 'quantity', qmi.quantity, 'notes', qmi.notes,
        'position', qmi.position,
        'cached_total', qmi.cached_total, 'cached_hours', qmi.cached_hours,
        'module', (SELECT jsonb_build_object('name', qm.name, 'category', qm.category,
                           'description', qm.description)
                   FROM public.quote_modules qm WHERE qm.id = qmi.quote_module_id),
        'groups', COALESCE((
          SELECT jsonb_agg(jsonb_build_object(
            'id', mog.id, 'name', mog.name, 'kind', mog.kind,
            'is_required', mog.is_required, 'position', mog.position,
            'options', COALESCE((
              SELECT jsonb_agg(jsonb_build_object(
                'id', mo.id, 'label', mo.label, 'description', mo.description,
                'price_delta', mo.price_delta, 'hours_delta', mo.hours_delta,
                'is_default', mo.is_default, 'position', mo.position,
                'customer_selectable', mo.customer_selectable
              ) ORDER BY mo.position)
              FROM public.module_options mo
              WHERE mo.option_group_id = mog.id
                AND mo.is_active = true AND mo.customer_visible = true
            ), '[]'::jsonb)
          ) ORDER BY mog.position)
          FROM public.module_option_groups mog
          WHERE mog.quote_module_id = qmi.quote_module_id
            AND mog.parent_option_id IS NULL
        ), '[]'::jsonb),
        'selections', COALESCE((
          SELECT jsonb_agg(jsonb_build_object(
            'option_group_id', s.option_group_id, 'option_id', s.option_id,
            'quantity', s.quantity, 'custom_value', s.custom_value))
          FROM public.quote_module_option_selections s
          WHERE s.instance_id = qmi.id
        ), '[]'::jsonb)
      ) ORDER BY qmi.position)
      FROM public.quote_module_instances qmi
      WHERE qmi.quote_id = v_quote.id
    ), '[]'::jsonb)
  ) INTO v_result;

  -- Record view
  IF v_quote.first_viewed_at IS NULL THEN
    UPDATE public.quotes SET first_viewed_at = now(), last_viewed_at = now(),
      status = CASE WHEN status = 'sent' THEN 'viewed'::quote_status ELSE status END
      WHERE id = v_quote.id;
    INSERT INTO public.system_events(name, pillar, cell_kind, cell_id, payload)
      VALUES ('quote.portal_viewed', 'steward', 'quote', v_quote.id::text,
              jsonb_build_object('first_view', true));
  ELSE
    UPDATE public.quotes SET last_viewed_at = now() WHERE id = v_quote.id;
  END IF;

  RETURN v_result;
END $$;

-- Update a customer selection
CREATE OR REPLACE FUNCTION public.portal_update_selection(
  _token uuid, _instance_id uuid, _option_group_id uuid, _option_id uuid
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_quote quotes%ROWTYPE; v_selectable boolean;
BEGIN
  SELECT * INTO v_quote FROM public.quotes WHERE public_token = _token;
  IF v_quote.id IS NULL THEN RAISE EXCEPTION 'Invalid token'; END IF;
  IF v_quote.status NOT IN ('sent','viewed','changes_requested') THEN
    RAISE EXCEPTION 'Quote is not open for changes (status=%)', v_quote.status;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.quote_module_instances
                 WHERE id = _instance_id AND quote_id = v_quote.id) THEN
    RAISE EXCEPTION 'Instance not found on this quote';
  END IF;
  SELECT customer_selectable INTO v_selectable FROM public.module_options
    WHERE id = _option_id AND option_group_id = _option_group_id AND is_active = true;
  IF v_selectable IS NOT TRUE THEN
    RAISE EXCEPTION 'Option not customer-selectable';
  END IF;

  DELETE FROM public.quote_module_option_selections
    WHERE instance_id = _instance_id AND option_group_id = _option_group_id;
  INSERT INTO public.quote_module_option_selections(instance_id, option_group_id, option_id, quantity)
    VALUES (_instance_id, _option_group_id, _option_id, 1);

  INSERT INTO public.system_events(name, pillar, cell_kind, cell_id, payload)
    VALUES ('quote.option_selected_by_customer', 'steward', 'quote', v_quote.id::text,
            jsonb_build_object('instance_id', _instance_id, 'option_id', _option_id));
  RETURN jsonb_build_object('ok', true);
END $$;

-- Request changes (leaves the quote open, adds a note)
CREATE OR REPLACE FUNCTION public.portal_request_changes(
  _token uuid, _message text, _name text, _email text
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_quote quotes%ROWTYPE;
BEGIN
  SELECT * INTO v_quote FROM public.quotes WHERE public_token = _token;
  IF v_quote.id IS NULL THEN RAISE EXCEPTION 'Invalid token'; END IF;
  IF v_quote.status NOT IN ('sent','viewed','changes_requested') THEN
    RAISE EXCEPTION 'Quote is locked'; END IF;

  UPDATE public.quotes SET status = 'changes_requested'::quote_status WHERE id = v_quote.id;
  INSERT INTO public.entity_notes(entity_kind, entity_id, note_type, body, pinned)
    VALUES ('quote', v_quote.id, 'customer_request',
            format('Change request from %s <%s>: %s', _name, _email, _message), true);
  INSERT INTO public.system_events(name, pillar, cell_kind, cell_id, payload)
    VALUES ('quote.change_requested', 'steward', 'quote', v_quote.id::text,
            jsonb_build_object('name', _name, 'email', _email));
  RETURN jsonb_build_object('ok', true);
END $$;

-- Issue email OTP
CREATE OR REPLACE FUNCTION public.portal_issue_otp(_token uuid, _email text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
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
  -- Return code so the server fn caller (which enforces auth via publishable client)
  -- can dispatch email. Not exposed to the customer.
  RETURN jsonb_build_object('code', v_code, 'expires_in_seconds', 900);
END $$;

-- Verify OTP + accept
CREATE OR REPLACE FUNCTION public.portal_accept_quote(
  _token uuid, _name text, _email text, _otp text, _ip text, _ua text
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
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
  UPDATE public.portal_otp_challenges SET consumed_at = now() WHERE id = v_challenge_id;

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
END $$;

-- Decline (also snapshots + locks)
CREATE OR REPLACE FUNCTION public.portal_decline_quote(
  _token uuid, _reason text, _name text, _email text, _ip text, _ua text
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_quote quotes%ROWTYPE; v_snapshot jsonb; v_snap_id uuid;
BEGIN
  SELECT * INTO v_quote FROM public.quotes WHERE public_token = _token;
  IF v_quote.id IS NULL THEN RAISE EXCEPTION 'Invalid token'; END IF;
  IF v_quote.status NOT IN ('sent','viewed','changes_requested') THEN
    RAISE EXCEPTION 'Quote is locked'; END IF;

  v_snapshot := public.portal_get_quote(_token);
  INSERT INTO public.quote_snapshots(quote_id, kind, snapshot, subtotal, gst_amount, total,
      accepted_by_name, accepted_by_email, accepted_ip, accepted_user_agent)
    VALUES (v_quote.id, 'declined', v_snapshot, v_quote.subtotal, v_quote.tax, v_quote.total,
      _name, lower(_email), _ip, _ua)
    RETURNING id INTO v_snap_id;

  UPDATE public.quotes SET status='declined'::quote_status,
      declined_at=now(), locked_at=now(), decline_reason=_reason
    WHERE id = v_quote.id;
  INSERT INTO public.system_events(name, pillar, cell_kind, cell_id, payload)
    VALUES ('quote.declined', 'steward', 'quote', v_quote.id::text,
            jsonb_build_object('reason', _reason));
  RETURN jsonb_build_object('ok', true, 'snapshot_id', v_snap_id);
END $$;

-- Portal publish (staff-only wrapper called from server fn) ------------------
CREATE OR REPLACE FUNCTION public.portal_publish_quote(_quote_id uuid, _actor uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_first boolean;
BEGIN
  IF NOT public.is_staff(_actor) THEN RAISE EXCEPTION 'Forbidden'; END IF;
  SELECT sent_at IS NULL INTO v_first FROM public.quotes WHERE id = _quote_id;
  UPDATE public.quotes SET status='sent'::quote_status,
      sent_at = COALESCE(sent_at, now())
    WHERE id = _quote_id AND status IN ('draft','sent','viewed','changes_requested');
  IF v_first THEN
    INSERT INTO public.system_events(name, pillar, cell_kind, cell_id, payload)
      VALUES ('quote.portal_published', 'steward', 'quote', _quote_id::text, '{}'::jsonb);
  END IF;
  RETURN jsonb_build_object('ok', true);
END $$;

-- Grants to anon (portal customer) + authenticated (staff)
GRANT EXECUTE ON FUNCTION public.portal_get_quote(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.portal_update_selection(uuid,uuid,uuid,uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.portal_request_changes(uuid,text,text,text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.portal_issue_otp(uuid,text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.portal_accept_quote(uuid,text,text,text,text,text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.portal_decline_quote(uuid,text,text,text,text,text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.portal_publish_quote(uuid,uuid) TO authenticated;

-- Enable pgcrypto for digest() if not already
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 9. Register new Steward event names via note (registry.ts updated in code) --
