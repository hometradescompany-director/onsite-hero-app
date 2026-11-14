// Owner-entered OpenAI key -> Atlas cloud Secret Manager. SERVER ONLY.
// Fixed descriptor and fixed secret name; no caller can choose a path.
// Never returns, logs or audits the value.

import { secretFingerprint } from "./key-derivation.server";
import { createSecretManagerSecret, secretManagerTransport } from "./root.server";
import { SECRET_MANAGER_NAMES } from "./resolver.server";

export const OPENAI_SECRET_MANAGER_NAME = SECRET_MANAGER_NAMES["OPENAI_API_KEY"]!;

const SHAPE = /^sk-[A-Za-z0-9_-]{20,300}$/;

export interface SaveDeps {
  authorize: () => Promise<void>;
  write?: (name: string, bytes: Uint8Array) => Promise<void>;
  audit?: (record: OpenAiCredentialAudit) => Promise<void>;
}

export interface OpenAiCredentialAudit {
  descriptorId: "OPENAI_API_KEY";
  secretName: string;
  fingerprint: string;
  savedAt: string;
  transport: string;
}

export interface SaveResult {
  saved: true;
  descriptorId: "OPENAI_API_KEY";
  fingerprint: string;
  savedAt: string;
}

export async function saveOpenAiCredential(value: unknown, deps: SaveDeps): Promise<SaveResult> {
  await deps.authorize();
  const v = typeof value === "string" ? value.trim() : "";
  if (!SHAPE.test(v)) throw new Error("That doesn't look like an OpenAI key.");
  if (secretManagerTransport() === "none") {
    throw new Error(
      "Atlas has no Google Cloud identity, so it cannot store the key. Link the Google Cloud connector (or set GOOGLE_CLOUD_SERVICE_ACCOUNT_JSON) with Secret Manager access first.",
    );
  }
  try {
    await (deps.write ?? createSecretManagerSecret)(OPENAI_SECRET_MANAGER_NAME, new TextEncoder().encode(v));
  } catch (error) {
    const detail = (error as { detail?: { httpStatus?: number; providerMessage?: string } })?.detail;
    const status = detail?.httpStatus;
    if (status === 403 && /SERVICE_DISABLED|has not been used|is disabled/.test(detail?.providerMessage ?? "")) {
      throw new Error("Atlas could not save the key: the Secret Manager API is switched off in the Google Cloud project.");
    }
    throw new Error(
      status === 403
        ? "Atlas could not save the key: the cloud identity lacks Secret Manager permission (needs secret create + version add)."
        : "Atlas could not save the key: the cloud Secret Manager refused or was unreachable.",
    );
  }
  const result: SaveResult = {
    saved: true,
    descriptorId: "OPENAI_API_KEY",
    fingerprint: await secretFingerprint(v),
    savedAt: new Date().toISOString(),
  };
  // Audit: who and when, plus a one-way fingerprint. Never the value.
  if (deps.audit) {
    try {
      await deps.audit({
        descriptorId: result.descriptorId,
        secretName: OPENAI_SECRET_MANAGER_NAME,
        fingerprint: result.fingerprint,
        savedAt: result.savedAt,
        transport: secretManagerTransport(),
      });
    } catch {
      // The key is already stored; an audit failure must not report a failed save.
    }
  }
  return result;
}
