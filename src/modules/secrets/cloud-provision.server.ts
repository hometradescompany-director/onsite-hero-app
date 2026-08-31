// Atlas secret bootstrap — least-privilege cloud provisioning. SERVER ONLY.
//
// Only two things are ever created here:
//   1. a private custody bucket (uniform access, public access prevented);
//   2. a service account with NO project IAM role, for drive.readonly use.
// Nothing grants a broad role, workspace access or Drive write scope.

import { cloudError } from "../cloud/errors";
import { redactedExcerpt } from "../cloud/redaction";
import { accessToken, authMethodInUse, projectId, region } from "../cloud/providers/google/auth.server";

export const CUSTODY_BUCKET_SUFFIX = "atlas-provenance-custody";
export const DRIVE_SERVICE_ACCOUNT_ID = "atlas-drive-readonly";

export interface BucketPolicy {
  name: string;
  location: string;
  uniformBucketLevelAccess: true;
  publicAccessPrevention: "enforced";
  storageClass: "STANDARD";
}

/** Deterministic, private-by-construction bucket policy. Pure — safe to test. */
export function custodyBucketPolicy(project: string, loc = "australia-southeast1"): BucketPolicy {
  return {
    name: `${project}-${CUSTODY_BUCKET_SUFFIX}`,
    location: loc.toUpperCase(),
    uniformBucketLevelAccess: true,
    publicAccessPrevention: "enforced",
    storageClass: "STANDARD",
  };
}

export type ProvisionState = "created" | "already_present" | "permission_denied" | "root_not_configured";

export interface BucketProvision {
  state: ProvisionState;
  bucket: string | null;
  policy: BucketPolicy | null;
}

export async function ensureCustodyBucket(dryRun = true): Promise<BucketProvision> {
  if (authMethodInUse() === "none") {
    return { state: "root_not_configured", bucket: null, policy: null };
  }
  const project = projectId();
  const policy = custodyBucketPolicy(project, region());
  if (dryRun) return { state: "already_present", bucket: policy.name, policy };

  const token = await accessToken();
  const res = await fetch(
    `https://storage.googleapis.com/storage/v1/b?project=${encodeURIComponent(project)}`,
    {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify({
        name: policy.name,
        location: policy.location,
        storageClass: policy.storageClass,
        iamConfiguration: {
          uniformBucketLevelAccess: { enabled: true },
          publicAccessPrevention: "enforced",
        },
      }),
    },
  );
  if (res.status === 409) return { state: "already_present", bucket: policy.name, policy };
  if (res.status === 403) return { state: "permission_denied", bucket: null, policy };
  if (!res.ok) {
    throw cloudError("service_unavailable", "request", "cloud_storage", {
      httpStatus: res.status,
      providerMessage: redactedExcerpt(await res.text()),
    });
  }
  return { state: "created", bucket: policy.name, policy };
}

export interface DriveIdentityProvision {
  state: ProvisionState;
  /** The only discloseable identity field. No key material, ever. */
  serviceAccountEmail: string | null;
  /** Scope is fixed read-only by contract. */
  scope: "https://www.googleapis.com/auth/drive.readonly";
  projectRolesGranted: readonly never[];
}

export function driveServiceAccountEmail(project: string): string {
  return `${DRIVE_SERVICE_ACCOUNT_ID}@${project}.iam.gserviceaccount.com`;
}

/**
 * Create the read-only Drive identity. No project role is attached: access is
 * granted solely by sharing the single raw source folder with this email.
 */
export async function ensureDriveReadonlyIdentity(dryRun = true): Promise<DriveIdentityProvision> {
  const base = {
    scope: "https://www.googleapis.com/auth/drive.readonly",
    projectRolesGranted: [],
  } as const;
  if (authMethodInUse() === "none") {
    return { ...base, state: "root_not_configured", serviceAccountEmail: null };
  }
  const project = projectId();
  const email = driveServiceAccountEmail(project);
  if (dryRun) return { ...base, state: "already_present", serviceAccountEmail: email };

  const token = await accessToken();
  const res = await fetch(
    `https://iam.googleapis.com/v1/projects/${encodeURIComponent(project)}/serviceAccounts`,
    {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify({
        accountId: DRIVE_SERVICE_ACCOUNT_ID,
        serviceAccount: { displayName: "Atlas Drive read-only custody intake" },
      }),
    },
  );
  if (res.status === 409) return { ...base, state: "already_present", serviceAccountEmail: email };
  if (res.status === 403) return { ...base, state: "permission_denied", serviceAccountEmail: null };
  if (!res.ok) {
    throw cloudError("service_unavailable", "request", "iam", {
      httpStatus: res.status,
      providerMessage: redactedExcerpt(await res.text()),
    });
  }
  return { ...base, state: "created", serviceAccountEmail: email };
}
