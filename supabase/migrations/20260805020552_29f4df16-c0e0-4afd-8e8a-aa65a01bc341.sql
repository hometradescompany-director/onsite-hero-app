-- 1) Trigger / internal helper functions: not callable via the API at all
REVOKE EXECUTE ON FUNCTION public.emit_attribute_event() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.emit_cost_event() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.emit_entity_attachment_event() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.emit_entity_note_event() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.emit_library_event() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.emit_migration_map_event() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.emit_relationship_event() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.enforce_quote_lock() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.snapshot_cost_change() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM anon, authenticated;

-- 2) Privileged operations: signed-in only (internal checks still apply)
REVOKE EXECUTE ON FUNCTION public.merge_customers(uuid, uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.transfer_property_primary(uuid, uuid, text) FROM anon;
REVOKE EXECUTE ON FUNCTION public.resolve_or_create_property(text, text, text, text) FROM anon;
REVOKE EXECUTE ON FUNCTION public.resolve_or_create_property_ex(text, text, text, text) FROM anon;
REVOKE EXECUTE ON FUNCTION public.portal_customer_rotate_token(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.portal_publish_quote(uuid, uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.has_permission(uuid, text) FROM anon;
