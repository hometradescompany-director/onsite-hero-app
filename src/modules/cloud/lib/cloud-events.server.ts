// Atlas Cloud — spine emissions. SERVER ONLY.
//
// The cloud registries only exist as far as the event spine can see them.
// Every human act (enable, disable, test, budget change) and every billable
// call lands here, on the strategy pillar, under the canonical `cloud.*`
// names already registered in the steward event registry.
//
// Emission is best-effort by design: cloud governance must never fail
// because observability failed.

import { adminEmitEvents, type AdminEmitEvent } from "@/modules/steward/lib/admin-emit";
import type { CloudServiceKey } from "../types";

const PILLAR = "strategy" as const;

/** Registry kinds these events belong to (mirrors the registry manifest). */
export const CLOUD_INTEGRATION_CELL = "cloud_integration";
export const CLOUD_BUDGET_CELL = "cloud_budget";

export async function emitIntegrationToggled(
  serviceKey: CloudServiceKey,
  enabled: boolean,
  actorUserId: string | null,
): Promise<void> {
  await adminEmitEvents(
    {
      name: enabled ? "cloud.integration.enabled" : "cloud.integration.disabled",
      pillar: PILLAR,
      cellKind: CLOUD_INTEGRATION_CELL,
      cellId: serviceKey,
      payload: { service_key: serviceKey, enabled },
    },
    { actorUserId },
  );
}

export async function emitIntegrationTested(
  serviceKey: CloudServiceKey,
  outcome: { ok: boolean; latencyMs: number | null; detail: string; errorCode: string | null },
  actorUserId: string | null,
): Promise<void> {
  await adminEmitEvents(
    {
      name: "cloud.integration.tested",
      pillar: PILLAR,
      cellKind: CLOUD_INTEGRATION_CELL,
      cellId: serviceKey,
      payload: {
        service_key: serviceKey,
        ok: outcome.ok,
        latency_ms: outcome.latencyMs,
        detail: outcome.detail,
        error_code: outcome.errorCode,
      },
    },
    { actorUserId },
  );
}

export async function emitBudgetUpdated(
  changedKeys: string[],
  actorUserId: string | null,
): Promise<void> {
  if (changedKeys.length === 0) return;
  await adminEmitEvents(
    {
      name: "cloud.budget.updated",
      pillar: PILLAR,
      cellKind: CLOUD_BUDGET_CELL,
      cellId: "singleton",
      // Values are ceilings, not secrets — the key names alone are not enough
      // to audit a change, so the changed field list is recorded.
      payload: { changed: changedKeys },
    },
    { actorUserId },
  );
}

export interface CallEmission {
  serviceKey: CloudServiceKey;
  purpose: string;
  model?: string | null;
  estimatedCostAud: number;
  success: boolean;
  errorCode?: string | null;
  actorUserId?: string | null;
  missionId?: string | null;
}

/**
 * One billable attempt. A refusal caused by a ceiling additionally raises
 * `cloud.budget.exceeded` so the budget registry, not just the integration
 * registry, carries the fact.
 */
export async function emitCallOutcome(call: CallEmission): Promise<void> {
  const budgetRefusal =
    !call.success &&
    (call.errorCode === "budget_exhausted" ||
      call.errorCode === "human_approval_required" ||
      call.errorCode === "cost_ceiling_exceeded" ||
      call.errorCode === "emergency_disabled" ||
      // The kill switch is a governance ceiling too: the adapters raise it as
      // `integration_disabled`, and the budget registry must hear about it.
      call.errorCode === "integration_disabled");

  const events: AdminEmitEvent[] = [
    {
      name: call.success ? ("cloud.call.recorded" as const) : ("cloud.call.refused" as const),
      pillar: PILLAR,
      cellKind: CLOUD_INTEGRATION_CELL,
      cellId: call.serviceKey,
      payload: {
        service_key: call.serviceKey,
        purpose: call.purpose,
        model: call.model ?? null,
        estimated_cost_aud: call.estimatedCostAud,
        success: call.success,
        error_code: call.errorCode ?? null,
        mission_id: call.missionId ?? null,
      },
    },
    ...(budgetRefusal
      ? [
          {
            name: "cloud.budget.exceeded" as const,
            pillar: PILLAR,
            cellKind: CLOUD_BUDGET_CELL,
            cellId: "singleton",
            payload: {
              service_key: call.serviceKey,
              purpose: call.purpose,
              reason: call.errorCode ?? "budget_exhausted",
            },
          },
        ]
      : []),
  ];

  await adminEmitEvents(events, { actorUserId: call.actorUserId ?? null });
}
