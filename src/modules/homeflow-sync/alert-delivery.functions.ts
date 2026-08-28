/**
 * Server-side delivery for HomeFlow remote-sync alerts.
 *
 * Sends an operator notification to a configured webhook target (Slack-style,
 * an email relay hook, or any HTTPS receiver). Configuration is server-only:
 * `HOMEFLOW_ALERT_WEBHOOK_URL`, optionally `HOMEFLOW_ALERT_EMAIL` as a routing
 * hint carried in the payload. Nothing is minted, and no Atlas contract, token
 * or claim content is transmitted — only the alert code, severity and a short
 * operator-facing summary.
 *
 * With no target configured the function is a no-op that reports why.
 */

import { createServerFn } from "@tanstack/react-start";

export interface AlertDeliveryResult {
  delivered: boolean;
  reason: "delivered" | "no-target-configured" | "invalid-target" | "delivery-failed";
  status?: number;
}

interface AlertDeliveryInput {
  code: string;
  severity: "warning" | "critical";
  message: string;
  at: string;
}

function validate(input: unknown): AlertDeliveryInput {
  const v = input as Partial<AlertDeliveryInput> | null;
  if (!v || typeof v.code !== "string" || typeof v.message !== "string") {
    throw new Error("alert delivery requires a code and a message");
  }
  const severity = v.severity === "critical" ? "critical" : "warning";
  return {
    code: v.code.slice(0, 120),
    severity,
    message: v.message.slice(0, 500),
    at: typeof v.at === "string" ? v.at : new Date().toISOString(),
  };
}

export const deliverSyncAlert = createServerFn({ method: "POST" })
  .inputValidator(validate)
  .handler(async ({ data }): Promise<AlertDeliveryResult> => {
    const { deliverAlertPayload } = await import("./alert-delivery.server");
    return deliverAlertPayload(data);
  });
