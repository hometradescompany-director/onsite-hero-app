// The recorded observation of the canonical delivery checkpoint (GitHub issue #254).
// Loaded as data: replacing the fixture with a newer observed copy is the only
// way this view advances. Nothing here reads GitHub at render time.
import {
  extractCheckpointFromIssueBody,
  parseDeliveryChecklist,
  projectDeliveryQueue,
  type DeliveryObservation,
  type DeliveryProjection,
} from "./delivery-checkpoint";

const RAW = import.meta.glob("./__fixtures__/issue-254-observed-*.md", {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;

export const DELIVERY_OBSERVATION: DeliveryObservation = {
  source: "https://github.com/hometradescompany-director/atlas/issues/254",
  witness:
    "GitHub CLI read of the canonical issue body (checkpoint block and checklist copied verbatim)",
  observedAt: "2026-12-07T01:15:00Z",
};

export type DeliveryView =
  { ok: true; projection: DeliveryProjection } | { ok: false; reason: string };

export function loadDeliveryView(now: string): DeliveryView {
  const body = Object.entries(RAW).sort(([a], [b]) => (a < b ? 1 : -1))[0]?.[1];
  if (!body) return { ok: false, reason: "No observed delivery checkpoint is recorded." };
  const cp = extractCheckpointFromIssueBody(body);
  if (!cp.ok) return { ok: false, reason: `${cp.code}: ${cp.detail}` };
  const projected = projectDeliveryQueue(cp.value, DELIVERY_OBSERVATION, {
    checklist: parseDeliveryChecklist(body),
    now,
  });
  return projected.ok
    ? { ok: true, projection: projected.value }
    : { ok: false, reason: `${projected.code}: ${projected.detail}` };
}
