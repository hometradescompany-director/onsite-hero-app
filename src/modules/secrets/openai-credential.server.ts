// Owner-entered OpenAI key -> Atlas cloud Secret Manager. SERVER ONLY.
// Fixed descriptor and fixed secret name; no caller can choose a path.
// Never returns, logs or audits the value.

import { authMethodInUse } from "../cloud/providers/google/auth.server";
import { secretFingerprint } from "./key-derivation.server";
import { createSecretManagerSecret } from "./root.server";
import { SECRET_MANAGER_NAMES } from "./resolver.server";

export const OPENAI_SECRET_MANAGER_NAME = SECRET_MANAGER_NAMES["OPENAI_API_KEY"]!;

const SHAPE = /^sk-[A-Za-z0-9_-]{20,300}$/;

export interface SaveDeps {
  authorize: () => Promise<void>;
  write?: (name: string, bytes: Uint8Array) => Promise<void>;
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
  if (authMethodInUse() === "none") {
    throw new Error(
      "Atlas has no Google Cloud identity, so it cannot store the key. Set GOOGLE_CLOUD_SERVICE_ACCOUNT_JSON (an account with Secret Manager access) first.",
    );
  }
  try {
    await (deps.write ?? createSecretManagerSecret)(OPENAI_SECRET_MANAGER_NAME, new TextEncoder().encode(v));
  } catch (error) {
    const status = (error as { detail?: { httpStatus?: number } })?.detail?.httpStatus;
    throw new Error(
      status === 403
        ? "Atlas could not save the key: the cloud identity lacks Secret Manager permission (needs secret create + version add)."
        : "Atlas could not save the key: the cloud Secret Manager refused or was unreachable.",
    );
  }
  return { saved: true, descriptorId: "OPENAI_API_KEY", fingerprint: await secretFingerprint(v), savedAt: new Date().toISOString() };
}
