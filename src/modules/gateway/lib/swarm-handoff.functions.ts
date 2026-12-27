// Atlas -> Swarm work hand-off (atlas-swarm-handoff/v1 over atlas-event/v1).
//
// Admin/owner only. Fails closed with a typed absence when the Swarm endpoint
// or token is not configured. Every request is recorded on the event spine
// before delivery, so the hand-off is attributable whether or not Swarm answers.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  buildWorkRequest,
  readWorkResult,
  readSwarmIngressAck,
  WORK_REQUESTED_EVENT,
  WORK_RESULT_EVENT,
} from "@/contracts/atlas-swarm-handoff/v1";
import { isRegisteredHandoffSubject, parseSwarmHandoffInput } from "./swarm-handoff-bounds";

async function requireAdminOrOwner(context: { supabase: any; userId: string }) {
  const [{ data: admin }, { data: owner }] = await Promise.all([
    context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" }),
    context.supabase.rpc("has_role", { _user_id: context.userId, _role: "owner" }),
  ]);
  if (!admin && !owner) throw new Error("Admin or owner required");
}

export const handWorkToSwarm = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  // Only code-fixed work kinds and a small flat parameter set may leave Atlas.
  .inputValidator((i: unknown) => parseSwarmHandoffInput(i))
  .handler(async ({ data, context }) => {
    await requireAdminOrOwner(context);
    // The subject is not the caller's to choose: it must be an identity Atlas has
    // registered and enabled, read with the caller's own access.
    const subject = await (context.supabase as any)
      .from("external_entity_map")
      .select("enabled")
      .eq("external_type", "agent_identity")
      .eq("external_id", data.subject_ref)
      .limit(20);
    if (!isRegisteredHandoffSubject(subject.data, subject.error)) {
      throw new Error("Refused: subject_ref is not a registered, enabled Atlas identity.");
    }
    const envelope = buildWorkRequest({
      event_id: crypto.randomUUID(),
      occurred_at: new Date().toISOString(),
      work_kind: data.work_kind,
      subject_ref: data.subject_ref,
      parameters: data.parameters,
    });

    const { adminEmitEvents } = await import("@/modules/steward/lib/admin-emit");
    await adminEmitEvents(
      [{
        name: WORK_REQUESTED_EVENT,
        pillar: "communications",
        cellKind: "federation_edge",
        cellId: "swarm-home-hub",
        payload: { event_id: envelope.event_id, work_kind: data.work_kind, subject_ref: envelope.subject_ref },
        occurredAt: envelope.occurred_at,
        dedupKey: `swarm-handoff:${envelope.event_id}`,
      }],
      { actorUserId: context.userId },
    );

    const url = process.env.SWARM_HANDOFF_URL;
    const token = process.env.SWARM_HANDOFF_TOKEN;
    if (!url || !token) {
      return {
        delivered: false,
        event_id: envelope.event_id,
        absence: "not-configured: SWARM_HANDOFF_URL / SWARM_HANDOFF_TOKEN are not set; the request is recorded but was not sent.",
      };
    }

    let res: Response;
    try {
      res = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
        body: JSON.stringify(envelope),
      });
    } catch (error) {
      return {
        delivered: false,
        event_id: envelope.event_id,
        absence: `unreachable: ${error instanceof Error ? error.message : "network error"}`,
      };
    }
    const text = await res.text();
    let body: unknown = null;
    try { body = JSON.parse(text); } catch { /* non-JSON reply stays typed below */ }
    const ack = res.status === 202 ? readSwarmIngressAck(envelope.event_id, body) : null;
    const error = body && typeof body === "object" ? (body as Record<string, unknown>)["error"] : undefined;
    return {
      delivered: !!ack && ack.correlation_matches,
      event_id: envelope.event_id,
      status: res.status,
      ack,
      absence: ack
        ? (ack.correlation_matches ? null : "correlation-mismatch: Swarm's correlation_id does not match event_id.")
        : `delivery-failed: Swarm answered ${res.status}${typeof error === "string" ? ` (${error})` : ""}.`,
    };
  });

/** Result evidence Swarm has returned for one hand-off, via the Gateway ingest. */
export const getSwarmHandoffResults = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { event_id: string }) => i)
  .handler(async ({ data, context }) => {
    await requireAdminOrOwner(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows, error } = await (supabaseAdmin as any)
      .from("system_events")
      .select("id,name,occurred_at,cell_id,payload")
      .eq("name", WORK_RESULT_EVENT)
      .eq("cell_kind", "gateway_client")
      .order("occurred_at", { ascending: false })
      .limit(200);
    if (error) throw new Error(error.message);
    const target = data.event_id.toLowerCase();
    return (rows ?? [])
      .map((r: any) => {
        const ev = readWorkResult(r.name, r.payload?.event_id ?? r.id, r.occurred_at, r.payload?.body);
        return ev ? { ...ev, atlas_event_id: r.id, gateway_client: r.cell_id } : null;
      })
      .filter((r: any) => r && r.correlation_event_id === target);
  });
