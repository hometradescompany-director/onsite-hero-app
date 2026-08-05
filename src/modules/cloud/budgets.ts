// Atlas Cloud — cost governance. Pure logic, no I/O, fully testable.
//
// Doctrine: default conservative, refuse before spending, escalate to a human
// rather than guess. Estimates are deliberately pessimistic.

import type { CloudBudgetSettings, CloudServiceKey } from "./types";
import { DEFAULT_BUDGET_SETTINGS } from "./types";

export type SpendVerdict = "allow" | "require_approval" | "deny";

export interface SpendRequest {
  service: CloudServiceKey;
  /** Pessimistic AUD estimate for this single action. */
  estimatedAud: number;
  /** Spend already recorded today / this month, in AUD. */
  spentTodayAud: number;
  spentThisMonthAud: number;
  /** Set true when a human has already approved this specific action. */
  approvedByHuman?: boolean;
}

export interface SpendAssessment {
  verdict: SpendVerdict;
  reason: string;
  remainingTodayAud: number;
  remainingMonthAud: number;
}

export function assessSpend(
  req: SpendRequest,
  settings: CloudBudgetSettings = DEFAULT_BUDGET_SETTINGS,
): SpendAssessment {
  const remainingTodayAud = round(settings.daily_budget_aud - req.spentTodayAud);
  const remainingMonthAud = round(settings.monthly_budget_aud - req.spentThisMonthAud);
  const base = { remainingTodayAud, remainingMonthAud };

  if (settings.emergency_disable) {
    return { verdict: "deny", reason: "Emergency disable switch is on.", ...base };
  }
  if (!Number.isFinite(req.estimatedAud) || req.estimatedAud < 0) {
    return { verdict: "deny", reason: "Cost estimate is missing or invalid.", ...base };
  }
  if (req.service === "vertex_ai" && req.estimatedAud > settings.vertex_per_request_ceiling_aud) {
    return {
      verdict: "deny",
      reason: `Estimate A$${req.estimatedAud.toFixed(4)} exceeds the per-request Vertex ceiling of A$${settings.vertex_per_request_ceiling_aud.toFixed(2)}.`,
      ...base,
    };
  }
  if (req.estimatedAud > remainingTodayAud) {
    return { verdict: "deny", reason: "Daily Google Cloud budget would be exceeded.", ...base };
  }
  if (req.estimatedAud > remainingMonthAud) {
    return { verdict: "deny", reason: "Monthly Google Cloud budget would be exceeded.", ...base };
  }
  if (req.estimatedAud >= settings.human_approval_threshold_aud && !req.approvedByHuman) {
    return {
      verdict: "require_approval",
      reason: `Estimate A$${req.estimatedAud.toFixed(2)} is at or above the human approval threshold of A$${settings.human_approval_threshold_aud.toFixed(2)}.`,
      ...base,
    };
  }
  return { verdict: "allow", reason: "Within budget.", ...base };
}

/** Pessimistic Vertex estimate. Rates are indicative and configurable upstream. */
export interface ModelRate {
  inputAudPerMillionTokens: number;
  outputAudPerMillionTokens: number;
}

export const DEFAULT_MODEL_RATES: Record<string, ModelRate> = {
  "gemini-2.5-flash": { inputAudPerMillionTokens: 0.55, outputAudPerMillionTokens: 2.2 },
  "gemini-2.5-pro": { inputAudPerMillionTokens: 2.2, outputAudPerMillionTokens: 17.5 },
  "text-embedding-004": { inputAudPerMillionTokens: 0.2, outputAudPerMillionTokens: 0 },
};

export function estimateVertexCostAud(
  model: string,
  inputTokens: number,
  maxOutputTokens: number,
  rates: Record<string, ModelRate> = DEFAULT_MODEL_RATES,
): number {
  const rate = rates[model] ?? { inputAudPerMillionTokens: 3, outputAudPerMillionTokens: 20 };
  const cost =
    (Math.max(0, inputTokens) / 1_000_000) * rate.inputAudPerMillionTokens +
    (Math.max(0, maxOutputTokens) / 1_000_000) * rate.outputAudPerMillionTokens;
  return round(cost, 6);
}

/** Rough token estimate: never under-estimates for Latin text. */
export function estimateTokens(text: string): number {
  if (!text) return 0;
  return Math.ceil(text.length / 3.5);
}

/** BigQuery on-demand: ~A$9.50 per TiB scanned. */
export function estimateBigQueryCostAud(bytesProcessed: number, audPerTiB = 9.5): number {
  return round((Math.max(0, bytesProcessed) / 1_099_511_627_776) * audPerTiB, 6);
}

export interface CreditForecast {
  remainingCreditAud: number;
  dailyBurnAud: number;
  daysRemaining: number | null;
  expiresOn: string | null;
  /** True when the credit runs out before it expires. */
  exhaustsBeforeExpiry: boolean | null;
}

export function forecastCredit(
  settings: CloudBudgetSettings,
  spentToDateAud: number,
  dailyBurnAud: number,
): CreditForecast {
  const remainingCreditAud = round(Math.max(0, settings.promotional_credit_aud - spentToDateAud));
  const daysRemaining = dailyBurnAud > 0 ? Math.floor(remainingCreditAud / dailyBurnAud) : null;
  let exhaustsBeforeExpiry: boolean | null = null;
  if (settings.promotional_credit_expires_on && daysRemaining !== null) {
    const msLeft = new Date(settings.promotional_credit_expires_on).getTime() - Date.now();
    const daysToExpiry = Math.floor(msLeft / 86_400_000);
    exhaustsBeforeExpiry = daysRemaining < daysToExpiry;
  }
  return {
    remainingCreditAud,
    dailyBurnAud: round(dailyBurnAud),
    daysRemaining,
    expiresOn: settings.promotional_credit_expires_on,
    exhaustsBeforeExpiry,
  };
}

export function validateBudgetSettings(s: Partial<CloudBudgetSettings>): string[] {
  const errors: string[] = [];
  const nonNegative: (keyof CloudBudgetSettings)[] = [
    "promotional_credit_aud", "daily_budget_aud", "monthly_budget_aud",
    "vertex_per_request_ceiling_aud", "storage_ceiling_gb", "human_approval_threshold_aud",
  ];
  for (const k of nonNegative) {
    const v = s[k];
    if (v !== undefined && (typeof v !== "number" || !Number.isFinite(v) || v < 0)) {
      errors.push(`${k} must be a non-negative number.`);
    }
  }
  if (s.daily_budget_aud !== undefined && s.monthly_budget_aud !== undefined && s.daily_budget_aud > s.monthly_budget_aud) {
    errors.push("Daily budget cannot exceed the monthly budget.");
  }
  if (s.bigquery_max_bytes_billed !== undefined && (s.bigquery_max_bytes_billed < 1_048_576 || s.bigquery_max_bytes_billed > 1_099_511_627_776)) {
    errors.push("BigQuery maximum bytes billed must be between 1 MiB and 1 TiB.");
  }
  if (s.cloud_run_max_instances !== undefined && (s.cloud_run_max_instances < 0 || s.cloud_run_max_instances > 20)) {
    errors.push("Cloud Run maximum instances must be between 0 and 20.");
  }
  return errors;
}

function round(n: number, dp = 2): number {
  const f = 10 ** dp;
  return Math.round(n * f) / f;
}
