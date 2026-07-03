
CREATE OR REPLACE VIEW public.knowledge_graph_edges AS
  SELECT id, from_kind, from_id, to_kind, to_id, relation, metadata, created_at
    FROM public.entity_relationships
  UNION ALL
  SELECT cp.id, 'customer', cp.customer_id, 'property', cp.property_id,
         COALESCE(cp.role, 'linked'),
         jsonb_build_object('is_primary', cp.is_primary, 'valid_from', cp.valid_from, 'valid_to', cp.valid_to),
         cp.created_at
    FROM public.customer_properties cp WHERE cp.valid_to IS NULL
  UNION ALL
  SELECT pa.id, 'asset', pa.id, 'property', pa.property_id, 'installed_at',
         jsonb_build_object('category', pa.category, 'name', pa.name), pa.created_at
    FROM public.property_assets pa
  UNION ALL
  SELECT j.id, 'job', j.id, 'property', j.property_id, 'at',
         jsonb_build_object('status', j.status), j.created_at
    FROM public.jobs j WHERE j.property_id IS NOT NULL
  UNION ALL
  SELECT j.id, 'job', j.id, 'customer', j.customer_id, 'for',
         jsonb_build_object('status', j.status), j.created_at
    FROM public.jobs j WHERE j.customer_id IS NOT NULL
  UNION ALL
  SELECT q.id, 'quote', q.id, 'customer', q.customer_id, 'for',
         jsonb_build_object('status', q.status), q.created_at
    FROM public.quotes q WHERE q.customer_id IS NOT NULL
  UNION ALL
  SELECT i.id, 'invoice', i.id, 'customer', i.customer_id, 'billed_to',
         jsonb_build_object('status', i.status), i.created_at
    FROM public.invoices i WHERE i.customer_id IS NOT NULL
  UNION ALL
  SELECT cl.id, 'communication', cl.communication_id,
         cl.target_kind, cl.target_id, 'about',
         jsonb_build_object('confidence', cl.confidence, 'reason', cl.reason),
         cl.created_at
    FROM public.communication_links cl;

ALTER VIEW public.knowledge_graph_edges SET (security_invoker = true);
