
ALTER TABLE public.customers
  ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS merged_into_id UUID REFERENCES public.customers(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS customers_merged_into_idx ON public.customers(merged_into_id);
CREATE INDEX IF NOT EXISTS customers_archived_at_idx ON public.customers(archived_at);

CREATE OR REPLACE FUNCTION public.merge_customers(_source uuid, _target uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_moved jsonb := '{}'::jsonb;
  v_count int;
  v_actor uuid := auth.uid();
BEGIN
  IF _source IS NULL OR _target IS NULL THEN RAISE EXCEPTION 'source and target required'; END IF;
  IF _source = _target THEN RAISE EXCEPTION 'source and target must differ'; END IF;
  IF NOT public.is_staff(v_actor) THEN RAISE EXCEPTION 'forbidden'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.customers WHERE id = _source) THEN
    RAISE EXCEPTION 'source customer not found'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.customers WHERE id = _target AND archived_at IS NULL) THEN
    RAISE EXCEPTION 'target customer not found or archived'; END IF;

  -- Repoint FK-owned tables
  UPDATE public.quotes                     SET customer_id = _target WHERE customer_id = _source;
  GET DIAGNOSTICS v_count = ROW_COUNT; v_moved := v_moved || jsonb_build_object('quotes', v_count);
  UPDATE public.jobs                       SET customer_id = _target WHERE customer_id = _source;
  GET DIAGNOSTICS v_count = ROW_COUNT; v_moved := v_moved || jsonb_build_object('jobs', v_count);
  UPDATE public.invoices                   SET customer_id = _target WHERE customer_id = _source;
  GET DIAGNOSTICS v_count = ROW_COUNT; v_moved := v_moved || jsonb_build_object('invoices', v_count);
  UPDATE public.leads                      SET customer_id = _target WHERE customer_id = _source;
  GET DIAGNOSTICS v_count = ROW_COUNT; v_moved := v_moved || jsonb_build_object('leads', v_count);
  UPDATE public.messages                   SET customer_id = _target WHERE customer_id = _source;
  GET DIAGNOSTICS v_count = ROW_COUNT; v_moved := v_moved || jsonb_build_object('messages', v_count);
  UPDATE public.communications             SET customer_id = _target WHERE customer_id = _source;
  GET DIAGNOSTICS v_count = ROW_COUNT; v_moved := v_moved || jsonb_build_object('communications', v_count);
  UPDATE public.inspiration_requests       SET customer_id = _target WHERE customer_id = _source;
  GET DIAGNOSTICS v_count = ROW_COUNT; v_moved := v_moved || jsonb_build_object('inspiration_requests', v_count);
  UPDATE public.job_documents              SET customer_id = _target WHERE customer_id = _source;
  GET DIAGNOSTICS v_count = ROW_COUNT; v_moved := v_moved || jsonb_build_object('job_documents', v_count);
  UPDATE public.maintenance_records        SET customer_id = _target WHERE customer_id = _source;
  GET DIAGNOSTICS v_count = ROW_COUNT; v_moved := v_moved || jsonb_build_object('maintenance_records', v_count);
  UPDATE public.recurring_schedules        SET customer_id = _target WHERE customer_id = _source;
  GET DIAGNOSTICS v_count = ROW_COUNT; v_moved := v_moved || jsonb_build_object('recurring_schedules', v_count);

  -- customer_properties: skip rows that would collide with an existing (target, property, role) link.
  DELETE FROM public.customer_properties src
   WHERE src.customer_id = _source
     AND EXISTS (
       SELECT 1 FROM public.customer_properties tgt
        WHERE tgt.customer_id = _target
          AND tgt.property_id = src.property_id
          AND tgt.role        = src.role
     );
  UPDATE public.customer_properties SET customer_id = _target WHERE customer_id = _source;
  GET DIAGNOSTICS v_count = ROW_COUNT; v_moved := v_moved || jsonb_build_object('customer_properties', v_count);

  UPDATE public.communication_sync_state   SET customer_id = _target WHERE customer_id = _source;
  GET DIAGNOSTICS v_count = ROW_COUNT; v_moved := v_moved || jsonb_build_object('communication_sync_state', v_count);

  -- Universal entity-core tables
  UPDATE public.entity_notes
     SET entity_id = _target
   WHERE entity_kind = 'customer' AND entity_id = _source;
  GET DIAGNOSTICS v_count = ROW_COUNT; v_moved := v_moved || jsonb_build_object('entity_notes', v_count);

  UPDATE public.entity_attachments
     SET entity_id = _target
   WHERE entity_kind = 'customer' AND entity_id = _source;
  GET DIAGNOSTICS v_count = ROW_COUNT; v_moved := v_moved || jsonb_build_object('entity_attachments', v_count);

  -- Relationships: drop self-links that would form after repoint; skip exact duplicates.
  DELETE FROM public.entity_relationships
   WHERE ( (from_kind='customer' AND from_id=_source AND to_kind='customer' AND to_id=_target)
        OR (from_kind='customer' AND from_id=_target AND to_kind='customer' AND to_id=_source) );

  DELETE FROM public.entity_relationships src
   WHERE src.from_kind='customer' AND src.from_id=_source
     AND EXISTS (SELECT 1 FROM public.entity_relationships t
                  WHERE t.from_kind='customer' AND t.from_id=_target
                    AND t.to_kind=src.to_kind AND t.to_id=src.to_id AND t.relation=src.relation);
  UPDATE public.entity_relationships SET from_id = _target
   WHERE from_kind='customer' AND from_id=_source;
  GET DIAGNOSTICS v_count = ROW_COUNT; v_moved := v_moved || jsonb_build_object('relationships_from', v_count);

  DELETE FROM public.entity_relationships src
   WHERE src.to_kind='customer' AND src.to_id=_source
     AND EXISTS (SELECT 1 FROM public.entity_relationships t
                  WHERE t.to_kind='customer' AND t.to_id=_target
                    AND t.from_kind=src.from_kind AND t.from_id=src.from_id AND t.relation=src.relation);
  UPDATE public.entity_relationships SET to_id = _target
   WHERE to_kind='customer' AND to_id=_source;
  GET DIAGNOSTICS v_count = ROW_COUNT; v_moved := v_moved || jsonb_build_object('relationships_to', v_count);

  -- Attributes / entity_tags (best-effort; ignore duplicates)
  BEGIN
    UPDATE public.entity_attributes SET entity_id = _target
     WHERE entity_kind='customer' AND entity_id=_source;
  EXCEPTION WHEN unique_violation THEN NULL;
  END;

  -- Archive the source
  UPDATE public.customers
     SET archived_at = now(), merged_into_id = _target, updated_at = now()
   WHERE id = _source;

  INSERT INTO public.system_events (name, pillar, cell_kind, cell_id, actor_user_id, payload)
  VALUES ('entity.merged', 'steward', 'customer', _source::text, v_actor,
          jsonb_build_object('source_id', _source, 'target_id', _target, 'moved', v_moved));

  RETURN jsonb_build_object('source', _source, 'target', _target, 'moved', v_moved);
END;
$$;

REVOKE ALL ON FUNCTION public.merge_customers(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.merge_customers(uuid, uuid) TO authenticated;
