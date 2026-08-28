/**
 * Server-only transport for operator alerts.
 *
 * Kept separate from `alert-delivery.functions.ts` so server-side callers
 * (e.g. the integration drain) can deliver an alert directly instead of going
 * through an RPC stub. Never transmits a token, claim content or subject data —
 * only a code, a severity and a short operator summary.
 */

export interface AlertPayload {
  code: string;
  severity: "warning" | "critical";
  message: string;
  at: string;
  /** Optional non-sensitive counters shown to the operator. */
  context?: Record<string, string | number | boolean | null>;
}

export interface AlertDeliveryResult {
  delivered: boolean;
  reason: "delivered" | "no-target-configured" | "invalid-target" | "delivery-failed";
  status?: number;
}

export async function deliverAlertPayload(
  payload: AlertPayload,
  fetchImpl: typeof fetch = fetch,
): Promise<AlertDeliveryResult> {
  const url = process.env["HOMEFLOW_ALERT_WEBHOOK_URL"];
  if (!url) return { delivered: false, reason: "no-target-configured" };
  if (!/^https:\/\//i.test(url)) return { delivered: false, reason: "invalid-target" };

  const email = process.env["HOMEFLOW_ALERT_EMAIL"] ?? null;
  const body = {
    source: "homeflow-remote-sync",
    code: payload.code,
    severity: payload.severity,
    at: payload.at,
    text: `[${payload.severity}] ${payload.code} — ${payload.message}`,
    context: payload.context ?? null,
    route_to_email: email,
  };

  try {
    const res = await fetchImpl(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    return res.ok
      ? { delivered: true, reason: "delivered", status: res.status }
      : { delivered: false, reason: "delivery-failed", status: res.status };
  } catch {
    return { delivered: false, reason: "delivery-failed" };
  }
}
