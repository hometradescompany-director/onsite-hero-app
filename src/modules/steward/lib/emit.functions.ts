// Steward — public emit() server functions.
//
// Single entry point for client-initiated event writes (the UI's
// `recordEvent` wrapper calls these). Server-internal callers should use
// `adminEmitEvents` from ./admin-emit which centralises validation, dedup,
// and the service-role round trip.

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { SystemEventInput } from "../types";
import { isKnownEventName } from "./registry";
import { adminEmitEvents } from "./admin-emit";

function validate(input: SystemEventInput) {
  if (!input?.name) throw new Error("emit: event name is required");
  if (!input?.pillar) throw new Error("emit: pillar is required");
  if (!isKnownEventName(input.name)) {
    // Caller-supplied text is never written to the server log.
    console.warn("[steward] an unregistered event name was submitted");
  }
  return input;
}

export const emitSystemEvent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(validate)
  .handler(async ({ data, context }) => {
    const inserted = await adminEmitEvents([data], {
      actorUserId: context.userId,
    });
    return { ok: true, inserted };
  });

export const emitSystemEvents = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { events: SystemEventInput[] }) => {
    if (!Array.isArray(input?.events) || input.events.length === 0) {
      throw new Error("emitSystemEvents: events[] required");
    }
    input.events.forEach(validate);
    return input;
  })
  .handler(async ({ data, context }) => {
    const inserted = await adminEmitEvents(data.events, {
      actorUserId: context.userId,
    });
    return { ok: true, inserted, requested: data.events.length };
  });
