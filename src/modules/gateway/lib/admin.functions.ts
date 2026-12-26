// Gateway admin — the human side of the customs gate.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { FEDERATION_REGISTRY } from "@/modules/software/federation";
import { projectComponentReceipts, type SpineEventRow } from "@/modules/software/component-receipts";
import type {
  GatewayCapabilityRow, GatewayCapsuleRow, GatewayClientRow,
  GatewayProposalRow, GatewayRequestRow, GatewayTokenRow, GatewayVerb,
} from "../types";
import { GATEWAY_VERBS } from "../types";

async function requireAdmin(supabase: any, userId: string): Promise<void> {
  const { data } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (data === true) return;
  const { data: owner } = await supabase.rpc("has_role", { _user_id: userId, _role: "owner" });
  if (owner !== true) throw new Error("Forbidden — gateway administration is admin-only");
}

async function emit(admin: any, name: string, cellId: string | null, payload: Record<string, unknown>) {
  await admin.from("system_events").insert({
    name, pillar: "steward", cell_kind: "gateway_client", cell_id: cellId, payload,
  });
}

export const listGatewayClients = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdmin(context.supabase, context.userId);
    const db = context.supabase as any;
    const [clients, caps, tokens] = await Promise.all([
      db.from("gateway_clients").select("*").order("created_at", { ascending: false }),
      db.from("gateway_capabilities").select("*").order("created_at", { ascending: false }),
      db.from("gateway_tokens").select("id,client_id,token_prefix,label,expires_at,revoked_at,last_used_at,created_at")
        .order("created_at", { ascending: false }),
    ]);
    return {
      clients: (clients.data ?? []) as GatewayClientRow[],
      capabilities: (caps.data ?? []) as GatewayCapabilityRow[],
      tokens: (tokens.data ?? []) as Omit<GatewayTokenRow, "token_hash">[],
    };
  });

export const registerGatewayClient = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { slug: string; name: string; kind?: string; description?: string }) => {
    const slug = String(i?.slug ?? "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    if (!slug) throw new Error("slug required");
    if (!i?.name?.trim()) throw new Error("name required");
    return {
      slug,
      name: String(i.name).trim().slice(0, 200),
      kind: (i.kind ?? "model").trim().slice(0, 50),
      description: i.description ? String(i.description).trim().slice(0, 1000) : null,
    };
  })
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;
    const { data: row, error } = await db
      .from("gateway_clients")
      .insert({ ...data, owner_user_id: context.userId, status: "active" })
      .select().single();
    if (error) throw new Error(error.message);
    await emit(db, "gateway.client.registered", row.id, { slug: row.slug, kind: row.kind });
    return { row: row as GatewayClientRow };
  });

export const setGatewayClientStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { id: string; status: "active" | "suspended" | "revoked" }) => {
    if (!i?.id) throw new Error("id required");
    if (!["active", "suspended", "revoked"].includes(i?.status)) throw new Error("invalid status");
    return { id: String(i.id), status: i.status };
  })
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;
    const { error } = await db.from("gateway_clients").update({ status: data.status }).eq("id", data.id);
    if (error) throw new Error(error.message);
    await emit(db, "gateway.client.status_changed", data.id, { status: data.status });
    return { ok: true };
  });

export const grantGatewayCapability = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { clientId: string; verb: GatewayVerb; subjectKind: string; expiresInDays?: number }) => {
    if (!i?.clientId) throw new Error("clientId required");
    if (!GATEWAY_VERBS.includes(i?.verb)) throw new Error("invalid verb");
    const subjectKind = String(i?.subjectKind ?? "").trim();
    if (!subjectKind) throw new Error("subjectKind required");
    const days = Number(i.expiresInDays);
    return {
      clientId: String(i.clientId),
      verb: i.verb,
      subjectKind,
      expiresInDays: Number.isFinite(days) && days > 0 ? Math.min(Math.trunc(days), 365) : 90,
    };
  })
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);
    const { isSealedSubject } = await import("./capability");
    if (isSealedSubject(data.subjectKind)) {
      throw new Error(`"${data.subjectKind}" is sealed — it cannot be granted to any external client`);
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;
    const expires = new Date(Date.now() + data.expiresInDays * 86_400_000).toISOString();
    const { data: row, error } = await db.from("gateway_capabilities").insert({
      client_id: data.clientId, verb: data.verb, subject_kind: data.subjectKind,
      granted_by: context.userId, expires_at: expires,
    }).select().single();
    if (error) throw new Error(error.message);
    await emit(db, "gateway.capability.granted", data.clientId, {
      verb: data.verb, subject_kind: data.subjectKind, expires_at: expires,
    });
    return { row: row as GatewayCapabilityRow };
  });

export const revokeGatewayCapability = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { id: string }) => {
    if (!i?.id) throw new Error("id required");
    return { id: String(i.id) };
  })
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;
    const { data: row, error } = await db.from("gateway_capabilities")
      .update({ revoked_at: new Date().toISOString() }).eq("id", data.id).select().single();
    if (error) throw new Error(error.message);
    await emit(db, "gateway.capability.revoked", row.client_id, {
      verb: row.verb, subject_kind: row.subject_kind,
    });
    return { ok: true };
  });

/** The raw token is returned exactly once and never stored in clear. */
export const issueGatewayToken = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { clientId: string; label?: string; expiresInDays?: number }) => {
    if (!i?.clientId) throw new Error("clientId required");
    const days = Number(i.expiresInDays);
    return {
      clientId: String(i.clientId),
      label: i.label ? String(i.label).trim().slice(0, 120) : null,
      expiresInDays: Number.isFinite(days) && days > 0 ? Math.min(Math.trunc(days), 365) : 30,
    };
  })
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);
    const { hashToken, mintToken } = await import("./pipeline.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;

    const { raw, prefix } = mintToken();
    const expires = new Date(Date.now() + data.expiresInDays * 86_400_000).toISOString();
    const { data: row, error } = await db.from("gateway_tokens").insert({
      client_id: data.clientId,
      token_hash: await hashToken(raw),
      token_prefix: prefix,
      label: data.label,
      created_by: context.userId,
      expires_at: expires,
    }).select("id,client_id,token_prefix,label,expires_at,created_at").single();
    if (error) throw new Error(error.message);
    await emit(db, "gateway.token.issued", data.clientId, { token_id: row.id, expires_at: expires });
    return { row, token: raw };
  });

export const revokeGatewayToken = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { id: string }) => {
    if (!i?.id) throw new Error("id required");
    return { id: String(i.id) };
  })
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;
    const { data: row, error } = await db.from("gateway_tokens")
      .update({ revoked_at: new Date().toISOString() }).eq("id", data.id).select().single();
    if (error) throw new Error(error.message);
    await emit(db, "gateway.token.revoked", row.client_id, { token_id: row.id });
    return { ok: true };
  });

export const listGatewayTraffic = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdmin(context.supabase, context.userId);
    const db = context.supabase as any;
    const [requests, capsules] = await Promise.all([
      db.from("gateway_requests").select("*").order("created_at", { ascending: false }).limit(100),
      db.from("gateway_capsules").select("*").order("created_at", { ascending: false }).limit(50),
    ]);
    return {
      requests: (requests.data ?? []) as GatewayRequestRow[],
      capsules: (capsules.data ?? []) as GatewayCapsuleRow[],
    };
  });

export const listGatewayProposals = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdmin(context.supabase, context.userId);
    const { data, error } = await (context.supabase as any)
      .from("gateway_proposals").select("*").order("created_at", { ascending: false }).limit(100);
    if (error) throw new Error(error.message);
    return { rows: (data ?? []) as GatewayProposalRow[] };
  });

export const reviewGatewayProposal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { id: string; decision: "accepted" | "rejected" | "returned"; notes?: string }) => {
    if (!i?.id) throw new Error("id required");
    if (!["accepted", "rejected", "returned"].includes(i?.decision)) throw new Error("invalid decision");
    return { id: String(i.id), decision: i.decision, notes: i.notes ? String(i.notes).slice(0, 2000) : null };
  })
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;
    const { data: row, error } = await db.from("gateway_proposals").update({
      status: data.decision,
      decision_notes: data.notes,
      reviewed_by: context.userId,
      reviewed_at: new Date().toISOString(),
    }).eq("id", data.id).select().single();
    if (error) throw new Error(error.message);
    // Accepting records the decision; it does not apply the change. Application
    // is a deliberate, separate human act inside the owning module.
    await emit(db, "gateway.proposal.reviewed", row.client_id, {
      proposal_id: row.id, kind: row.kind, decision: data.decision,
    });
    return { row: row as GatewayProposalRow };
  });

/** Visible acknowledgements: accepted consumer events, projected under federation identity. Metadata only. */
export const listComponentReceipts = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdmin(context.supabase, context.userId);
    const { data, error } = await (context.supabase as any)
      .from("system_events")
      .select("id,name,cell_kind,cell_id,occurred_at,created_at,payload")
      .eq("cell_kind", "gateway_client")
      .order("created_at", { ascending: false })
      .limit(500);
    if (error) throw new Error(error.message);
    return projectComponentReceipts((data ?? []) as SpineEventRow[], FEDERATION_REGISTRY);
  });
