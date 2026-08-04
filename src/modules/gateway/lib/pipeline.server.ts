// Gateway request pipeline — token verification, capability enforcement, audit.
//
// Server-only. Every path through here writes a gateway_requests row and emits
// a gateway.* event, whether the request was served or refused.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { GatewayCapabilityRow, GatewayClientRow, GatewayVerb, RefusalShape } from "../types";
import { isSealedSubject, matchCapability, refuseMissingCapability } from "./capability";

export const GATEWAY_TOKEN_PREFIX = "atlas_gw_";

/** SHA-256 hex of a raw token. Only hashes are ever stored. */
export async function hashToken(raw: string): Promise<string> {
  const bytes = new TextEncoder().encode(raw);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function mintToken(): { raw: string; prefix: string } {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const body = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  const raw = `${GATEWAY_TOKEN_PREFIX}${body}`;
  return { raw, prefix: raw.slice(0, GATEWAY_TOKEN_PREFIX.length + 8) };
}

export class GatewayRefusal extends Error {
  readonly refusal: RefusalShape;
  readonly statusCode: number;
  constructor(refusal: RefusalShape, statusCode = 403) {
    super(refusal.reason);
    this.name = "GatewayRefusal";
    this.refusal = refusal;
    this.statusCode = statusCode;
  }
}

export interface GatewayContext {
  requestId: string;
  client: GatewayClientRow;
  tokenId: string;
  capabilities: GatewayCapabilityRow[];
  admin: SupabaseClient;
}

function bearer(request: Request): string | null {
  const header = request.headers.get("authorization") ?? "";
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  return match?.[1]?.trim() ?? null;
}

async function loadAdmin(): Promise<SupabaseClient> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as unknown as SupabaseClient;
}

/** Resolve the caller. Throws GatewayRefusal with a structured stage on failure. */
export async function authenticateGateway(request: Request): Promise<GatewayContext> {
  const raw = bearer(request);
  const admin = await loadAdmin();
  const requestId = crypto.randomUUID();

  if (!raw || !raw.startsWith(GATEWAY_TOKEN_PREFIX)) {
    throw new GatewayRefusal({ reason: "missing or malformed gateway token", stage: "token" }, 401);
  }

  const tokenHash = await hashToken(raw);
  const { data: token } = await (admin as any)
    .from("gateway_tokens")
    .select("*")
    .eq("token_hash", tokenHash)
    .maybeSingle();

  if (!token) throw new GatewayRefusal({ reason: "unknown gateway token", stage: "token" }, 401);
  if (token.revoked_at) throw new GatewayRefusal({ reason: "gateway token revoked", stage: "token" }, 401);
  if (token.expires_at && new Date(token.expires_at) <= new Date()) {
    throw new GatewayRefusal({ reason: "gateway token expired", stage: "token" }, 401);
  }

  const { data: client } = await (admin as any)
    .from("gateway_clients")
    .select("*")
    .eq("id", token.client_id)
    .maybeSingle();

  if (!client) throw new GatewayRefusal({ reason: "gateway client not found", stage: "client" }, 401);
  if (client.status !== "active") {
    throw new GatewayRefusal({ reason: `gateway client is ${client.status}`, stage: "client" }, 403);
  }

  const { data: caps } = await (admin as any)
    .from("gateway_capabilities")
    .select("*")
    .eq("client_id", client.id);

  await (admin as any)
    .from("gateway_tokens")
    .update({ last_used_at: new Date().toISOString() })
    .eq("id", token.id);

  return {
    requestId,
    client: client as GatewayClientRow,
    tokenId: token.id as string,
    capabilities: (caps ?? []) as GatewayCapabilityRow[],
    admin,
  };
}

/** Deny-by-default authorization for one verb against one subject kind. */
export function authorize(ctx: GatewayContext, verb: GatewayVerb, subjectKind: string): void {
  if (isSealedSubject(subjectKind)) {
    throw new GatewayRefusal(
      { reason: `subject kind "${subjectKind}" is sealed and never leaves Atlas`, stage: "sealed" },
      403,
    );
  }
  const grant = matchCapability(ctx.capabilities, verb, subjectKind);
  if (!grant) throw new GatewayRefusal(refuseMissingCapability(verb, subjectKind), 403);
}

interface AuditInput {
  admin: SupabaseClient;
  requestId: string;
  clientId: string | null;
  tokenId: string | null;
  method: string;
  path: string;
  verb: string | null;
  subjectKind: string | null;
  allowed: boolean;
  statusCode: number;
  refusal?: RefusalShape | null;
  durationMs: number;
}

async function audit(input: AuditInput): Promise<void> {
  const admin = input.admin as any;
  await admin.from("gateway_requests").insert({
    request_id: input.requestId,
    client_id: input.clientId,
    token_id: input.tokenId,
    method: input.method,
    path: input.path,
    verb: input.verb,
    subject_kind: input.subjectKind,
    allowed: input.allowed,
    status_code: input.statusCode,
    refusal_reason: input.refusal?.reason ?? null,
    refusal_stage: input.refusal?.stage ?? null,
    duration_ms: input.durationMs,
  });

  await admin.from("system_events").insert({
    name: input.allowed ? "gateway.request.served" : "gateway.request.refused",
    pillar: "steward",
    cell_kind: "gateway_client",
    cell_id: input.clientId,
    payload: {
      request_id: input.requestId,
      method: input.method,
      path: input.path,
      verb: input.verb,
      subject_kind: input.subjectKind,
      status_code: input.statusCode,
      refusal_reason: input.refusal?.reason ?? null,
      refusal_stage: input.refusal?.stage ?? null,
    },
    dedup_key: `gateway:${input.requestId}`,
  });
}

export interface HandlerMeta {
  verb: GatewayVerb;
  subjectKind: string;
}

/**
 * Wrap a gateway handler: authenticate, authorize, run, audit — always.
 * `meta` may depend on the parsed body, so it is resolved lazily.
 */
export async function serveGateway(
  request: Request,
  resolveMeta: HandlerMeta | (() => Promise<HandlerMeta> | HandlerMeta),
  run: (ctx: GatewayContext, meta: HandlerMeta) => Promise<unknown>,
): Promise<Response> {
  const started = Date.now();
  const path = new URL(request.url).pathname;
  let ctx: GatewayContext | null = null;
  let meta: HandlerMeta | null = null;

  try {
    ctx = await authenticateGateway(request);
    meta = typeof resolveMeta === "function" ? await resolveMeta() : resolveMeta;
    authorize(ctx, meta.verb, meta.subjectKind);
    const body = await run(ctx, meta);
    await audit({
      admin: ctx.admin, requestId: ctx.requestId, clientId: ctx.client.id, tokenId: ctx.tokenId,
      method: request.method, path, verb: meta.verb, subjectKind: meta.subjectKind,
      allowed: true, statusCode: 200, durationMs: Date.now() - started,
    });
    return Response.json(
      { ok: true, request_id: ctx.requestId, data: body },
      { headers: { "x-atlas-request-id": ctx.requestId, "cache-control": "no-store" } },
    );
  } catch (error) {
    const refusal: RefusalShape =
      error instanceof GatewayRefusal
        ? error.refusal
        : { reason: error instanceof Error ? error.message : "internal gateway error", stage: "internal" };
    const statusCode = error instanceof GatewayRefusal ? error.statusCode : 500;
    const requestId = ctx?.requestId ?? crypto.randomUUID();

    try {
      const admin = ctx?.admin ?? (await loadAdmin());
      await audit({
        admin, requestId, clientId: ctx?.client.id ?? null, tokenId: ctx?.tokenId ?? null,
        method: request.method, path, verb: meta?.verb ?? null, subjectKind: meta?.subjectKind ?? null,
        allowed: false, statusCode, refusal, durationMs: Date.now() - started,
      });
    } catch {
      // Auditing must never mask the refusal the caller needs to see.
    }

    return Response.json(
      {
        ok: false,
        request_id: requestId,
        refusal: {
          reason: refusal.reason,
          stage: refusal.stage,
          ...(refusal.missingCapability ? { missing_capability: refusal.missingCapability } : {}),
        },
      },
      { status: statusCode, headers: { "x-atlas-request-id": requestId, "cache-control": "no-store" } },
    );
  }
}

export async function readJson(request: Request): Promise<Record<string, unknown>> {
  try {
    const body = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      throw new GatewayRefusal({ reason: "body must be a JSON object", stage: "input" }, 400);
    }
    return body as Record<string, unknown>;
  } catch (error) {
    if (error instanceof GatewayRefusal) throw error;
    throw new GatewayRefusal({ reason: "invalid JSON body", stage: "input" }, 400);
  }
}

export function requireString(body: Record<string, unknown>, key: string, max = 500): string {
  const value = body[key];
  if (typeof value !== "string" || !value.trim()) {
    throw new GatewayRefusal({ reason: `"${key}" is required`, stage: "input" }, 400);
  }
  if (value.length > max) {
    throw new GatewayRefusal({ reason: `"${key}" exceeds ${max} characters`, stage: "input" }, 400);
  }
  return value.trim();
}

export function optionalString(body: Record<string, unknown>, key: string, max = 2000): string | null {
  const value = body[key];
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string") {
    throw new GatewayRefusal({ reason: `"${key}" must be a string`, stage: "input" }, 400);
  }
  if (value.length > max) {
    throw new GatewayRefusal({ reason: `"${key}" exceeds ${max} characters`, stage: "input" }, 400);
  }
  return value.trim();
}

export function clampLimit(value: unknown, fallback = 25, max = 100): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(Math.max(Math.trunc(n), 1), max);
}
