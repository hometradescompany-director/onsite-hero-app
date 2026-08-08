/**
 * External entity registration — server-only resolve-or-create.
 *
 * Idempotent on (client_id, external_type, external_id). The unique index of
 * the same name is the real guarantee; the read-first path is an optimisation
 * and the insert conflict path is the correctness path under concurrency.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import {
  EXTERNAL_ENTITY_CONTRACT, EntityContractError, resolveExisting,
  type EntityRegistrationRequest, type EntityRegistrationResult, type ExternalMapRow,
} from "./external-map";

const SELECT = "atlas_entity_kind, atlas_entity_id, external_type, external_id, enabled, created_at";

async function readMapping(
  admin: SupabaseClient,
  clientId: string,
  request: Pick<EntityRegistrationRequest, "external_type" | "external_id">,
): Promise<ExternalMapRow | null> {
  const { data, error } = await (admin as any)
    .from("external_entity_map")
    .select(SELECT)
    .eq("client_id", clientId)
    .eq("external_type", request.external_type)
    .eq("external_id", request.external_id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data ?? null) as ExternalMapRow | null;
}

export async function registerExternalEntity(
  admin: SupabaseClient,
  clientId: string,
  request: EntityRegistrationRequest,
): Promise<EntityRegistrationResult> {
  const existing = await readMapping(admin, clientId, request);
  if (existing) return resolveExisting(existing, request);

  const { data, error } = await (admin as any)
    .from("external_entity_map")
    .insert({
      client_id: clientId,
      external_type: request.external_type,
      external_id: request.external_id,
      atlas_entity_kind: request.atlas_entity_kind,
      metadata: request.metadata,
    })
    .select(SELECT)
    .single();

  if (error) {
    // Lost a race against a concurrent identical registration — the winner's
    // row is the answer, which keeps the operation idempotent.
    const raced = await readMapping(admin, clientId, request);
    if (raced) return resolveExisting(raced, request);
    throw new Error(error.message);
  }

  const row = data as ExternalMapRow;
  return {
    contract: EXTERNAL_ENTITY_CONTRACT,
    atlas_entity_kind: row.atlas_entity_kind,
    atlas_entity_id: row.atlas_entity_id,
    external_type: row.external_type,
    external_id: row.external_id,
    created: true,
    enabled: row.enabled,
    registered_at: row.created_at,
    note: "New Atlas entity identity minted for this external identity.",
  };
}

/** Resolve without creating. Used by consumers that expect a prior registration. */
export async function resolveExternalEntity(
  admin: SupabaseClient,
  clientId: string,
  request: Pick<EntityRegistrationRequest, "external_type" | "external_id">,
): Promise<ExternalMapRow> {
  const row = await readMapping(admin, clientId, request);
  if (!row) {
    throw new EntityContractError(
      `No mapping for "${request.external_type}:${request.external_id}" under this client.`,
      404,
      "external_id",
    );
  }
  return row;
}
