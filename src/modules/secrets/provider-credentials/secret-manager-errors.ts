// Classify a Secret Manager write failure without carrying any provider text forward.

export type SecretManagerWriteFailure = "service_disabled" | "permission_denied" | "refused";

export function classifySecretManagerWriteError(error: unknown): SecretManagerWriteFailure {
  const detail = (error as { detail?: { httpStatus?: number; providerMessage?: string } })?.detail;
  if (detail?.httpStatus !== 403) return "refused";
  return /SERVICE_DISABLED|has not been used|is disabled/.test(detail.providerMessage ?? "")
    ? "service_disabled"
    : "permission_denied";
}

/**
 * Blocker text for the person saving a key. It names the permissions needed
 * but never the cloud project or the secret's storage location; those go to
 * the server log only.
 */
export function describeSecretManagerBlocker(
  failure: SecretManagerWriteFailure,
  ctx: { projectId: string | null; secretRef: string },
): string {
  if (failure !== "refused") {
    console.error("secret manager write blocked", {
      failure, project: ctx.projectId ?? "(GOOGLE_CLOUD_PROJECT not set)", secretRef: ctx.secretRef,
    });
  }
  switch (failure) {
    case "service_disabled":
      return "Not saved: the Secret Manager API (secretmanager.googleapis.com) is disabled in the connected Google Cloud project. A project owner must enable it.";
    case "permission_denied":
      return "Not saved: the Google Cloud connector's service account lacks Secret Manager permission in the connected project. It needs secretmanager.secrets.create and secretmanager.versions.add to save, and secretmanager.versions.access to use.";
    default:
      return "Not saved: Google Secret Manager refused the request or could not be reached.";
  }
}
