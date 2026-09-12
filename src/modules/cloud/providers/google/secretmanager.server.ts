// Atlas Cloud — Secret Manager reachability probe. SERVER ONLY.
//
// This module NEVER reads a secret payload. It answers one question only:
// can the existing Google identity reach the Secret Manager API at all?
// Atlas keeps its own secret registry; this is reachability, not a store.

import { cloudError, classifyGoogleFailure } from "../../errors";
import { redactedExcerpt } from "../../redaction";
import { accessToken, authMethodInUse, projectId } from "./auth.server";

const SERVICE = "secret_manager";

export interface ProbeResult {
  ok: boolean;
  latencyMs: number;
  detail: string;
}

/**
 * Cheapest safe call: list at most one secret NAME. Never `:access`, so no
 * secret value can be observed even in an error path.
 */
export async function secretManagerHealthCheck(): Promise<ProbeResult> {
  const started = Date.now();
  if (authMethodInUse() === "none") {
    return { ok: false, latencyMs: 0, detail: "missing_credentials" };
  }
  try {
    const url =
      `https://secretmanager.googleapis.com/v1/projects/${encodeURIComponent(projectId())}/secrets?pageSize=1`;
    const res = await fetch(url, {
      method: "GET",
      headers: { authorization: `Bearer ${await accessToken()}` },
    });
    if (!res.ok) {
      throw cloudError(classifyGoogleFailure(res.status, await res.text()), "response", SERVICE, {
        httpStatus: res.status,
      });
    }
    return { ok: true, latencyMs: Date.now() - started, detail: "secret manager reachable (names only)" };
  } catch (e) {
    const detail =
      typeof e === "object" && e !== null && "detail" in e
        ? String((e as { detail: { code: string } }).detail.code)
        : redactedExcerpt(String(e), 120);
    return { ok: false, latencyMs: Date.now() - started, detail };
  }
}
