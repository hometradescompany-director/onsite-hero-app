// Atlas Cloud — normalised failure taxonomy.
//
// Every provider fails differently. Atlas refuses differently only when the
// *meaning* differs. Callers switch on CloudErrorCode, never on HTTP status
// or provider message text.

export type CloudErrorCode =
  | "missing_credentials"
  | "invalid_credentials"
  | "api_disabled"
  | "permission_denied"
  | "billing_unavailable"
  | "rate_limited"
  | "timeout"
  | "cost_ceiling_exceeded"
  | "budget_exhausted"
  | "integration_disabled"
  | "human_approval_required"
  | "invalid_model_response"
  | "invalid_structured_json"
  | "upload_rejected"
  | "service_unavailable"
  | "unknown";

export interface CloudErrorDetail {
  code: CloudErrorCode;
  /** Which stage refused: config | auth | policy | request | response. */
  stage: "config" | "auth" | "policy" | "request" | "response";
  service: string;
  httpStatus?: number;
  /** Provider text, already redacted. */
  providerMessage?: string;
  /** Present when a policy guard refused: what matched, and under which request id. */
  refusal?: {
    requestId: string;
    matchedPattern: string;
    matchIndex: number;
    matchedIn: "raw" | "canonical";
    sqlFingerprint: string;
    actorUserId?: string;
  };
  retryable: boolean;
}

export class CloudError extends Error {
  readonly detail: CloudErrorDetail;
  constructor(detail: CloudErrorDetail, message?: string) {
    super(message ?? `${detail.service}: ${detail.code} (${detail.stage})`);
    this.name = "CloudError";
    this.detail = detail;
  }
}

const RETRYABLE = new Set<CloudErrorCode>(["rate_limited", "timeout", "service_unavailable"]);

export function cloudError(
  code: CloudErrorCode,
  stage: CloudErrorDetail["stage"],
  service: string,
  extra: {
    httpStatus?: number;
    providerMessage?: string;
    refusal?: CloudErrorDetail["refusal"];
  } = {},
): CloudError {
  return new CloudError({
    code,
    stage,
    service,
    retryable: RETRYABLE.has(code),
    ...(extra.httpStatus !== undefined ? { httpStatus: extra.httpStatus } : {}),
    ...(extra.providerMessage !== undefined ? { providerMessage: extra.providerMessage } : {}),
    ...(extra.refusal !== undefined ? { refusal: extra.refusal } : {}),
  });
}

/**
 * Map a Google Cloud HTTP failure onto the Atlas taxonomy.
 * Body is matched case-insensitively; status alone is never enough
 * (403 covers both "API not enabled" and "caller lacks the role").
 */
export function classifyGoogleFailure(status: number, body: string): CloudErrorCode {
  const b = (body || "").toLowerCase();
  if (b.includes("has not been used in project") || b.includes("service_disabled") || b.includes("api is not enabled")) {
    return "api_disabled";
  }
  if (b.includes("billing") && (b.includes("disabled") || b.includes("not been enabled") || b.includes("account"))) {
    return "billing_unavailable";
  }
  if (status === 401) return "invalid_credentials";
  if (status === 403) return "permission_denied";
  if (status === 429 || b.includes("resource_exhausted") || b.includes("quota")) return "rate_limited";
  if (status === 408 || b.includes("deadline_exceeded")) return "timeout";
  if (status === 503 || status === 502 || status === 504) return "service_unavailable";
  return "unknown";
}

export function isCloudError(e: unknown): e is CloudError {
  return e instanceof CloudError;
}
