// Which record a permission history entry may name.
// A caller chooses the record reference, so it is kept only when the caller's
// own access confirms the record belongs to their active organisation; any
// malformed value, failed lookup or other answer leaves the entry unlinked.
const KIND = /^[a-z_]{1,40}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Rpc = { rpc: (fn: string, args: Record<string, unknown>) => PromiseLike<{ data: unknown; error: unknown }> };

export async function auditTarget(
  supabase: Rpc, entityType: string | null | undefined, entityId: string | null | undefined,
): Promise<{ entity_type: string | null; entity_id: string | null }> {
  const none = { entity_type: null, entity_id: null };
  if (!entityType || !entityId || !KIND.test(entityType) || !UUID.test(entityId)) return none;
  try {
    const { data, error } = await supabase.rpc("entity_in_active_org", { _kind: entityType, _id: entityId });
    return !error && data === true ? { entity_type: entityType, entity_id: entityId } : none;
  } catch {
    return none;
  }
}
