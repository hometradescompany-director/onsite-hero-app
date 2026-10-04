// GET  /api/public/v1/events — read the Steward spine tail through the gate.
// POST /api/public/v1/events — a consumer writes one of its own events in.
//
// Ingestion is idempotent on the consumer's own stable event UUID: replaying a
// delivery returns the first landing rather than duplicating the spine.
import { createFileRoute } from "@tanstack/react-router";
import { EventContractError, eventDedupKey, parseEventIngest } from "@/modules/gateway/lib/event-ingest";
import { GatewayRefusal, clampLimit, readJson, serveGateway } from "@/modules/gateway/lib/pipeline.server";
import { eventNameAllowed, matchCapability } from "@/modules/gateway/lib/capability";


export const Route = createFileRoute("/api/public/v1/events")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        return serveGateway(request, { verb: "read", subjectKind: "event" }, async (ctx) => {
          const limit = clampLimit(url.searchParams.get("limit"), 25, 100);
          const name = url.searchParams.get("name");
          let query = (ctx.admin as any)
            .from("system_events")
            .select("id,name,pillar,cell_kind,cell_id,occurred_at")
            .order("occurred_at", { ascending: false })
            .limit(limit);
          if (name) query = query.ilike("name", `${name}%`);
          const { data, error } = await query;
          if (error) throw new Error(error.message);
          return { events: data ?? [], limit };
        });
      },

      POST: async ({ request }) => {
        let parsed: ReturnType<typeof parseEventIngest> | null = null;

        return serveGateway(
          request,
          async () => {
            const body = await readJson(request);
            try {
              parsed = parseEventIngest(body);
            } catch (error) {
              if (error instanceof EventContractError) {
                throw new GatewayRefusal(
                  { reason: error.message, stage: error.privacy ? "privacy" : "input" },
                  error.status,
                );
              }
              throw error;
            }
            return { verb: "observe" as const, subjectKind: "event" };
          },
          async (ctx) => {
            const event = parsed!;
            const grant = matchCapability(ctx.capabilities, "observe", "event");
            if (!grant || !eventNameAllowed(grant, event.name)) {
              throw new GatewayRefusal(
                {
                  reason: `capability observe:event does not cover event name "${event.name}"`,
                  stage: "capability",
                  missingCapability: `observe:event[${event.name}]`,
                },
                403,
              );
            }
            const dedupKey = eventDedupKey(ctx.client.slug, event.event_id);
            const select = "id,name,occurred_at,created_at";

            const existing = await (ctx.admin as any)
              .from("system_events")
              .select(select)
              .eq("dedup_key", dedupKey)
              .maybeSingle();
            if (existing.error) throw new Error(existing.error.message);
            if (existing.data) {
              return {
                contract: event.contract,
                event_id: event.event_id,
                atlas_event_id: existing.data.id,
                accepted: false,
                duplicate: true,
                note: "Already ingested. Replays are idempotent on the consumer event id.",
              };
            }

            const inserted = await (ctx.admin as any)
              .from("system_events")
              .insert({
                name: event.name,
                pillar: "intelligence",
                cell_kind: "gateway_client",
                cell_id: ctx.client.slug,
                occurred_at: event.occurred_at,
                dedup_key: dedupKey,
                payload: {
                  contract: event.contract,
                  source_event_id: event.event_id,
                  source_sequence: event.source_sequence,
                  subject_ref: event.subject_ref,
                  atlas_entity_id: event.atlas_entity_id,
                  body: event.payload,
                },
              })
              .select(select)
              .single();

            if (inserted.error) {
              // Concurrent identical delivery won the unique index.
              const raced = await (ctx.admin as any)
                .from("system_events")
                .select(select)
                .eq("dedup_key", dedupKey)
                .maybeSingle();
              if (raced.data) {
                return {
                  contract: event.contract,
                  event_id: event.event_id,
                  atlas_event_id: raced.data.id,
                  accepted: false,
                  duplicate: true,
                  note: "Already ingested. Replays are idempotent on the consumer event id.",
                };
              }
              throw new Error(inserted.error.message);
            }

            return {
              contract: event.contract,
              event_id: event.event_id,
              atlas_event_id: inserted.data.id,
              accepted: true,
              duplicate: false,
              note: "Recorded on the Atlas spine. Ingestion never mutates a registry.",
            };
          },
        );
      },
    },
  },
});

