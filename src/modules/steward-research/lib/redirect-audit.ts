// Steward Research — redirect hop auditing.
//
// A retrieval that walks a redirect chain must leave the same trail whether it
// completed or was refused: one event per hop, carrying the hop URL and, for a
// refusal, the reason it was stopped. This module is the single place that
// turns an adapter hop trail into auditable events, so the mapping can be
// tested without a network or a database.
import type { RedirectHop } from "./fetch-adapter.server";
import type { AdminEmitEvent } from "@/modules/steward/lib/admin-emit";

export const REDIRECT_FOLLOWED_EVENT = "research.source.redirect_followed";
export const REDIRECT_REFUSED_EVENT = "research.source.redirect_refused";

/**
 * Map an ordered hop trail to ordered system events.
 *
 * Invariants asserted by the tests:
 *  - exactly one event per hop, in the order the hops occurred
 *  - a followed hop names both `from` and `to`; reason is null
 *  - a refused hop names `from` and carries a non-empty reason
 *  - every event is scoped to the mission that requested retrieval
 */
export function redirectHopEvents(
  missionId: string,
  originUrl: string,
  hops: ReadonlyArray<RedirectHop>,
): AdminEmitEvent[] {
  return hops.map((hop, index) => ({
    name: hop.outcome === "followed" ? REDIRECT_FOLLOWED_EVENT : REDIRECT_REFUSED_EVENT,
    pillar: "steward" as const,
    cellKind: "research_mission",
    cellId: missionId,
    payload: {
      originUrl,
      hopIndex: index,
      from: hop.from,
      to: hop.to,
      location: hop.location,
      status: hop.status,
      outcome: hop.outcome,
      reason: hop.reason,
    },
  }));
}
