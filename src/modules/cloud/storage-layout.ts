// Atlas Cloud — object storage architecture (pure policy + validation).
//
// Private by default. Signed URLs only. Every object is addressable back to a
// mission and, where relevant, an evidence item.

export type StorageZone = "raw" | "staged" | "processed" | "derived" | "exports" | "tmp" | "backups";

export interface ZonePolicy {
  zone: StorageZone;
  purpose: string;
  /** Lifecycle deletion in days. null = retained until an explicit deletion. */
  retentionDays: number | null;
  maxObjectBytes: number;
  allowedContentTypes: string[]; // "*" means any
  /** Signed URL lifetime when temporary access is granted. */
  signedUrlSeconds: number;
  requiresChecksum: boolean;
}

const MB = 1024 * 1024;

export const STORAGE_ZONES: ZonePolicy[] = [
  {
    zone: "raw",
    purpose: "Unmodified source documents exactly as retrieved.",
    retentionDays: 1095,
    maxObjectBytes: 100 * MB,
    allowedContentTypes: ["application/pdf", "text/html", "text/plain", "image/jpeg", "image/png", "image/webp"],
    signedUrlSeconds: 300,
    requiresChecksum: true,
  },
  {
    zone: "staged",
    purpose: "Normalised uploads awaiting review or extraction.",
    retentionDays: 365,
    maxObjectBytes: 100 * MB,
    allowedContentTypes: ["application/pdf", "text/plain", "application/json", "image/jpeg", "image/png", "image/webp"],
    signedUrlSeconds: 300,
    requiresChecksum: true,
  },
  {
    zone: "processed",
    purpose: "Machine-readable output of document processing.",
    retentionDays: 365,
    maxObjectBytes: 50 * MB,
    allowedContentTypes: ["application/json", "text/plain"],
    signedUrlSeconds: 300,
    requiresChecksum: true,
  },
  {
    zone: "derived",
    purpose: "Research snapshots, map exports and generated artefacts.",
    retentionDays: 365,
    maxObjectBytes: 50 * MB,
    allowedContentTypes: ["application/json", "application/pdf", "image/png", "image/webp", "text/csv"],
    signedUrlSeconds: 600,
    requiresChecksum: false,
  },
  {
    zone: "exports",
    purpose: "Reports produced for humans.",
    retentionDays: 180,
    maxObjectBytes: 50 * MB,
    allowedContentTypes: ["application/pdf", "text/csv", "application/json"],
    signedUrlSeconds: 900,
    requiresChecksum: false,
  },
  {
    zone: "tmp",
    purpose: "Scratch space for in-flight processing.",
    retentionDays: 7,
    maxObjectBytes: 200 * MB,
    allowedContentTypes: ["*"],
    signedUrlSeconds: 120,
    requiresChecksum: false,
  },
  {
    zone: "backups",
    purpose: "Backups explicitly approved for storage in Google Cloud.",
    retentionDays: 365,
    maxObjectBytes: 2048 * MB,
    allowedContentTypes: ["application/gzip", "application/zip", "application/octet-stream"],
    signedUrlSeconds: 300,
    requiresChecksum: true,
  },
];

export function zonePolicy(zone: StorageZone): ZonePolicy {
  const p = STORAGE_ZONES.find((z) => z.zone === zone);
  if (!p) throw new Error(`Unknown storage zone: ${zone}`);
  return p;
}

export interface ObjectMetadata {
  missionId?: string;
  evidenceId?: string;
  sha256?: string;
  /** Set when this object intentionally duplicates something Atlas already holds. */
  duplicateOf?: string;
  duplicateReason?: string;
}

export interface UploadIntent {
  zone: StorageZone;
  filename: string;
  contentType: string;
  sizeBytes: number;
  metadata: ObjectMetadata;
}

export interface UploadDecision {
  ok: boolean;
  objectPath?: string;
  errors: string[];
}

const SAFE_NAME = /^[A-Za-z0-9._-]{1,180}$/;

/** Deterministic object key. Mission-first so lifecycle and deletion stay simple. */
export function objectPath(intent: UploadIntent, at = new Date()): string {
  const day = at.toISOString().slice(0, 10);
  const mission = intent.metadata.missionId ?? "unattributed";
  return `${intent.zone}/${mission}/${day}/${intent.filename}`;
}

export function validateUpload(intent: UploadIntent, at = new Date()): UploadDecision {
  const errors: string[] = [];
  let policy: ZonePolicy | null = null;
  try {
    policy = zonePolicy(intent.zone);
  } catch {
    errors.push(`Unknown storage zone '${intent.zone}'.`);
  }

  if (!SAFE_NAME.test(intent.filename)) {
    errors.push("Filename must be 1-180 characters of letters, digits, dot, dash or underscore.");
  }
  if (intent.filename.includes("..")) errors.push("Filename must not traverse paths.");

  if (policy) {
    if (!Number.isFinite(intent.sizeBytes) || intent.sizeBytes <= 0) {
      errors.push("Upload size must be a positive number of bytes.");
    } else if (intent.sizeBytes > policy.maxObjectBytes) {
      errors.push(`Upload exceeds the ${intent.zone} zone limit of ${Math.round(policy.maxObjectBytes / MB)} MB.`);
    }
    const allowed = policy.allowedContentTypes;
    if (!allowed.includes("*") && !allowed.includes(intent.contentType)) {
      errors.push(`Content type '${intent.contentType}' is not permitted in the ${intent.zone} zone.`);
    }
    if (policy.requiresChecksum && !/^[a-f0-9]{64}$/.test(intent.metadata.sha256 ?? "")) {
      errors.push(`The ${intent.zone} zone requires a sha256 checksum.`);
    }
  }

  if (intent.metadata.duplicateOf && !intent.metadata.duplicateReason) {
    errors.push("A duplicate object must record why the duplicate exists.");
  }

  return errors.length > 0
    ? { ok: false, errors }
    : { ok: true, objectPath: objectPath(intent, at), errors: [] };
}

/** Lifecycle rules in the shape Cloud Storage expects — for the setup checklist. */
export function lifecycleRules(): { action: string; condition: Record<string, unknown> }[] {
  return STORAGE_ZONES.filter((z) => z.retentionDays !== null).map((z) => ({
    action: "Delete",
    condition: { age: z.retentionDays, matchesPrefix: [`${z.zone}/`] },
  }));
}
