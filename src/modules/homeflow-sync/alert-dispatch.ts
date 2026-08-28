/**
 * Client-side alert dispatcher.
 *
 * Bridges the runtime's `SyncAlert` hook to a delivery target while keeping the
 * runtime itself pure and transport-free. Deduplicates repeated alerts within a
 * cooldown window so a flapping gate cannot spam the target.
 */

import type { SyncAlert } from "./runtime";

export interface AlertDeliveryOutcome {
  delivered: boolean;
  reason: string;
  code: string;
  at: string;
}

export interface AlertDispatcherOptions {
  /** Transport. Defaults to the `deliverSyncAlert` server function. */
  send?: (alert: SyncAlert) => Promise<{ delivered: boolean; reason: string }>;
  /** Only deliver alerts at or above this severity. */
  minSeverity?: "warning" | "critical";
  cooldownMs?: number;
  now?: () => number;
  onOutcome?: (outcome: AlertDeliveryOutcome) => void;
}

const RANK = { warning: 1, critical: 2 } as const;

export function createAlertDispatcher(options: AlertDispatcherOptions = {}) {
  const cooldownMs = options.cooldownMs ?? 60_000;
  const minSeverity = options.minSeverity ?? "warning";
  const now = options.now ?? (() => Date.now());
  const lastSent = new Map<string, number>();

  const send =
    options.send ??
    (async (alert: SyncAlert) => {
      const { deliverSyncAlert } = await import("./alert-delivery.functions");
      return deliverSyncAlert({
        data: {
          code: alert.code,
          severity: alert.severity,
          message: alert.message,
          at: alert.at,
        },
      });
    });

  return async function dispatch(alert: SyncAlert): Promise<AlertDeliveryOutcome> {
    const at = new Date(now()).toISOString();
    if (RANK[alert.severity] < RANK[minSeverity]) {
      const outcome = { delivered: false, reason: "below-min-severity", code: alert.code, at };
      options.onOutcome?.(outcome);
      return outcome;
    }
    const previous = lastSent.get(alert.code);
    if (previous !== undefined && now() - previous < cooldownMs) {
      const outcome = { delivered: false, reason: "deduplicated", code: alert.code, at };
      options.onOutcome?.(outcome);
      return outcome;
    }
    lastSent.set(alert.code, now());
    try {
      const result = await send(alert);
      const outcome = { delivered: result.delivered, reason: result.reason, code: alert.code, at };
      options.onOutcome?.(outcome);
      return outcome;
    } catch {
      const outcome = { delivered: false, reason: "delivery-failed", code: alert.code, at };
      options.onOutcome?.(outcome);
      return outcome;
    }
  };
}
