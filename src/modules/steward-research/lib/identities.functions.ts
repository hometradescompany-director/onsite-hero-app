// Steward Research — identity reconciliation and evidence-backed relationships.
//
// Research identities are stored as aliases on `entity_attributes`
// (entity_kind = 'research_identity'), so two names resolve to one identity
// without creating a duplicate. Relationships reuse `entity_relationships`.

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { adminEmitEvents } from "@/modules/steward/lib/admin-emit";

const IDENTITY_KIND = "research_identity";

function normaliseAlias(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

export const listIdentities = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { missionId: string }) => {
    if (!input?.missionId) throw new Error("missionId required");
    return input;
  })
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase
      .from("entity_attributes")
      .select("*")
      .eq("entity_kind", IDENTITY_KIND)
      .eq("key", "alias")
      .order("created_at", { ascending: true });
    if (error) throw new Error(error.message);

    const scoped = (rows ?? []).filter(
      (r) => (r.value as Record<string, unknown> | null)?.["missionId"] === data.missionId,
    );
    const byIdentity = new Map<string, { id: string; label: string; aliases: string[] }>();
    for (const r of scoped) {
      const v = (r.value ?? {}) as Record<string, string>;
      const entry = byIdentity.get(r.entity_id) ?? { id: r.entity_id, label: v["label"] ?? v["alias"] ?? "", aliases: [] };
      if (v["alias"]) entry.aliases.push(v["alias"]);
      if (!entry.label && v["label"]) entry.label = v["label"];
      byIdentity.set(r.entity_id, entry);
    }
    return { identities: Array.from(byIdentity.values()) };
  });

/**
 * Resolve an alias to an identity. If the normalised alias already exists in
 * this mission, the existing identity is returned — never a duplicate.
 */
export const reconcileIdentity = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { missionId: string; alias: string; label?: string }) => {
    if (!input?.missionId) throw new Error("missionId required");
    if (!input?.alias?.trim()) throw new Error("An alias is required.");
    return input;
  })
  .handler(async ({ data, context }) => {
    const alias = data.alias.trim();
    const normalised = normaliseAlias(alias);

    const { data: rows, error } = await context.supabase
      .from("entity_attributes")
      .select("*")
      .eq("entity_kind", IDENTITY_KIND)
      .eq("key", "alias");
    if (error) throw new Error(error.message);

    const scoped = (rows ?? []).filter(
      (r) => (r.value as Record<string, unknown> | null)?.["missionId"] === data.missionId,
    );
    const match = scoped.find(
      (r) => (r.value as Record<string, string>)["normalised"] === normalised,
    );
    if (match) {
      return { identityId: match.entity_id, created: false, alias };
    }

    // A second alias for a known label attaches to that identity.
    const label = (data.label ?? alias).trim();
    const sameLabel = scoped.find(
      (r) => normaliseAlias((r.value as Record<string, string>)["label"] ?? "") === normaliseAlias(label),
    );
    const identityId = sameLabel?.entity_id ?? crypto.randomUUID();

    const { error: insErr } = await context.supabase.from("entity_attributes").insert({
      entity_kind: IDENTITY_KIND,
      entity_id: identityId,
      key: "alias",
      data_type: "json",
      value: { missionId: data.missionId, alias, normalised, label },
      source: "steward_research",
      confidence: 0.8,
      effective_from: new Date().toISOString(),
      created_by: context.userId,
    });
    if (insErr) throw new Error(insErr.message);

    await adminEmitEvents(
      { name: "research.identity.reconciled", pillar: "steward", cellKind: "research_identity", cellId: identityId, payload: { missionId: data.missionId, alias, merged: Boolean(sameLabel) } },
      { actorUserId: context.userId },
    );
    return { identityId, created: !sameLabel, alias };
  });

export const listResearchRelationships = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { missionId: string }) => {
    if (!input?.missionId) throw new Error("missionId required");
    return input;
  })
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase
      .from("entity_relationships")
      .select("*")
      .eq("from_kind", "research_identity")
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return {
      relationships: (rows ?? []).filter(
        (r) => (r.metadata as Record<string, unknown> | null)?.["missionId"] === data.missionId,
      ),
    };
  });

/** A relationship without at least one evidence link cannot be submitted. */
export const proposeRelationship = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: {
    missionId: string; fromId: string; toId: string; relation: string;
    sourceId: string; excerpt?: string; strength?: number;
  }) => {
    if (!input?.missionId) throw new Error("missionId required");
    if (!input?.fromId || !input?.toId) throw new Error("Both identities are required.");
    if (input.fromId === input.toId) throw new Error("A relationship needs two distinct identities.");
    if (!input?.relation?.trim()) throw new Error("A relation type is required.");
    if (!input?.sourceId) throw new Error("A relationship needs at least one evidence link.");
    return input;
  })
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase
      .from("entity_relationships")
      .insert({
        from_kind: "research_identity",
        from_id: data.fromId,
        to_kind: "research_identity",
        to_id: data.toId,
        relation: data.relation.trim().toUpperCase(),
        strength: data.strength ?? 0.5,
        metadata: { missionId: data.missionId, origin: "steward_research" },
        created_by: context.userId,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);

    const { error: evErr } = await context.supabase.from("research_evidence_links").insert({
      mission_id: data.missionId,
      source_id: data.sourceId,
      target_kind: "relationship",
      target_id: row.id,
      excerpt: data.excerpt ?? null,
      created_by: context.userId,
    });
    if (evErr) {
      // Evidence is mandatory: undo rather than keep an unevidenced edge.
      await context.supabase.from("entity_relationships").delete().eq("id", row.id);
      throw new Error(`Evidence link failed, relationship discarded: ${evErr.message}`);
    }

    await adminEmitEvents(
      { name: "research.relationship.proposed", pillar: "steward", cellKind: "research_relationship", cellId: row.id, payload: { missionId: data.missionId, relation: row.relation } },
      { actorUserId: context.userId },
    );
    return { relationship: row };
  });

// ---------------------------------------------------------------------------
// Place — an identity may carry a point in space so it can be projected on a
// map view. Stored as a second attribute key on the same identity entity.
// ---------------------------------------------------------------------------

export const listIdentityPlaces = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { missionId: string }) => {
    if (!input?.missionId) throw new Error("missionId required");
    return input;
  })
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase
      .from("entity_attributes")
      .select("*")
      .eq("entity_kind", IDENTITY_KIND)
      .eq("key", "place")
      .order("created_at", { ascending: true });
    if (error) throw new Error(error.message);
    const scoped = (rows ?? []).filter(
      (r) => (r.value as Record<string, unknown> | null)?.["missionId"] === data.missionId,
    );
    // Latest write per identity wins.
    const byIdentity = new Map<string, { identityId: string; lat: number; lng: number; place: string | null }>();
    for (const r of scoped) {
      const v = (r.value ?? {}) as Record<string, unknown>;
      byIdentity.set(r.entity_id, {
        identityId: r.entity_id,
        lat: Number(v["lat"]),
        lng: Number(v["lng"]),
        place: (v["place"] as string | undefined) ?? null,
      });
    }
    return { places: Array.from(byIdentity.values()).filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng)) };
  });

export const setIdentityPlace = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { missionId: string; identityId: string; lat: number; lng: number; place?: string }) => {
    if (!input?.missionId) throw new Error("missionId required");
    if (!input?.identityId) throw new Error("An identity is required.");
    const lat = Number(input.lat);
    const lng = Number(input.lng);
    if (!Number.isFinite(lat) || lat < -90 || lat > 90) throw new Error("Latitude must be between -90 and 90.");
    if (!Number.isFinite(lng) || lng < -180 || lng > 180) throw new Error("Longitude must be between -180 and 180.");
    return { ...input, lat, lng };
  })
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("entity_attributes").insert({
      entity_kind: IDENTITY_KIND,
      entity_id: data.identityId,
      key: "place",
      data_type: "json",
      value: { missionId: data.missionId, lat: data.lat, lng: data.lng, place: data.place ?? null },
      source: "steward_research",
      confidence: 0.7,
      effective_from: new Date().toISOString(),
      created_by: context.userId,
    });
    if (error) throw new Error(error.message);

    await adminEmitEvents(
      { name: "research.identity.placed", pillar: "steward", cellKind: "research_identity", cellId: data.identityId, payload: { missionId: data.missionId, lat: data.lat, lng: data.lng } },
      { actorUserId: context.userId },
    );
    return { ok: true };
  });
