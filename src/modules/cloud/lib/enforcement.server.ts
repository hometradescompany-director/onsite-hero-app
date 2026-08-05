// Atlas Cloud — runtime budget enforcement. SERVER ONLY.
//
// Doctrine: governance is not a caller's courtesy, it is a property of the
// adapter. Every billable provider call passes through this gate, regardless
// of which module invoked it. Callers cannot opt out; they can only supply a
// fresher snapshot.
//
// This module must never import a provider adapter (the adapters import it).

import { assessSpend } from "../budgets";
import { cloudError } from "../errors";
import { DEFAULT_BUDGET_SETTINGS } from "../types";
import type { CloudBudgetSettings, CloudServiceKey } from "../types";

export interface BudgetSnapshot {
  settings: CloudBudgetSettings;
  spentTodayAud: number;
  spentThisMonthAud: number;
  /** Bytes already held in the object store, used against storage_ceiling_gb. */
  storedBytes: number;
  /** Per-service kill switch, mirrored from public.cloud_integrations. */
  enabled: Partial<Record<CloudServiceKey, boolean>>;
  fetchedAtMs: number;
}

/** A snapshot is trusted for this long before the source is consulted again. */
export const SNAPSHOT_TTL_MS = 30_000;

const GIB = 1_073_741_824;

let cached: BudgetSnapshot | null = null;
let inflight: Promise<BudgetSnapshot> | null = null;

export function emptySnapshot(): BudgetSnapshot {
  return {
    settings: { ...DEFAULT_BUDGET_SETTINGS },
    spentTodayAud: 0,
    spentThisMonthAud: 0,
    storedBytes: 0,
    enabled: {},
    fetchedAtMs: Date.now(),
  };
}

/** Publish a snapshot the caller already paid to read (console request path). */
export function setBudgetSnapshot(patch: Partial<BudgetSnapshot>): BudgetSnapshot {
  cached = { ...emptySnapshot(), ...cached, ...patch, fetchedAtMs: Date.now() };
  return cached;
}

/** Force the next enforcement to re-read the source of truth. */
export function invalidateBudgetSnapshot(): void {
  cached = null;
  inflight = null;
}

function fresh(s: BudgetSnapshot | null, now: number): s is BudgetSnapshot {
  return s !== null && now - s.fetchedAtMs < SNAPSHOT_TTL_MS;
}

/**
 * Current governing snapshot. Falls back to the conservative defaults only
 * when the source cannot be read — refusing is cheaper than overspending.
 */
export async function currentSnapshot(): Promise<BudgetSnapshot> {
  const now = Date.now();
  if (fresh(cached, now)) return cached;
  if (inflight) return inflight;
  inflight = (async () => {
    try {
      const src = await import("./budget-source.server");
      cached = await src.loadBudgetSnapshot();
    } catch {
      cached = emptySnapshot();
    }
    inflight = null;
    return cached;
  })();
  return inflight;
}

/** Optimistic in-memory accrual so bursts inside one TTL window still count. */
export function noteSpend(aud: number): void {
  if (!cached || !Number.isFinite(aud) || aud <= 0) return;
  cached = {
    ...cached,
    spentTodayAud: cached.spentTodayAud + aud,
    spentThisMonthAud: cached.spentThisMonthAud + aud,
  };
}

export function noteStoredBytes(bytes: number): void {
  if (!cached || !Number.isFinite(bytes) || bytes <= 0) return;
  cached = { ...cached, storedBytes: cached.storedBytes + bytes };
}

function assertEnabled(snapshot: BudgetSnapshot, service: CloudServiceKey): void {
  if (snapshot.settings.emergency_disable) {
    throw cloudError("integration_disabled", "policy", service, {
      providerMessage: "The Atlas cloud emergency disable switch is on.",
    });
  }
  if (snapshot.enabled[service] === false) {
    throw cloudError("integration_disabled", "policy", service, {
      providerMessage: `${service} is switched off in the Atlas cloud console.`,
    });
  }
}

export interface ModelCallIntent {
  service: CloudServiceKey;
  model: string;
  estimatedAud: number;
  approvedByHuman?: boolean;
}

/** Gate for any model call. Throws before a single token is sent. */
export async function enforceModelCall(intent: ModelCallIntent): Promise<BudgetSnapshot> {
  const snapshot = await currentSnapshot();
  assertEnabled(snapshot, intent.service);

  const assessment = assessSpend(
    {
      service: intent.service,
      estimatedAud: intent.estimatedAud,
      spentTodayAud: snapshot.spentTodayAud,
      spentThisMonthAud: snapshot.spentThisMonthAud,
      ...(intent.approvedByHuman !== undefined ? { approvedByHuman: intent.approvedByHuman } : {}),
    },
    snapshot.settings,
  );

  if (assessment.verdict === "require_approval") {
    throw cloudError("human_approval_required", "policy", intent.service, {
      providerMessage: assessment.reason,
    });
  }
  if (assessment.verdict === "deny") {
    const ceilingBreach = intent.estimatedAud > snapshot.settings.vertex_per_request_ceiling_aud;
    throw cloudError(ceilingBreach ? "cost_ceiling_exceeded" : "budget_exhausted", "policy", intent.service, {
      providerMessage: assessment.reason,
    });
  }
  return snapshot;
}

export interface WarehouseQueryIntent {
  requestedMaxBytesBilled: number;
  dryRun: boolean;
  /** Pessimistic AUD if the query actually ran at the clamped ceiling. */
  worstCaseAud: number;
}

export interface WarehouseQueryDecision {
  maxBytesBilled: number;
  snapshot: BudgetSnapshot;
}

/**
 * Gate for warehouse reads. The settings ceiling is authoritative: a caller
 * may ask for less, never for more. Dry runs bill nothing, so they only face
 * the kill switch and the byte clamp.
 */
export async function enforceWarehouseQuery(intent: WarehouseQueryIntent): Promise<WarehouseQueryDecision> {
  const snapshot = await currentSnapshot();
  const service: CloudServiceKey = "bigquery";
  if (!intent.dryRun) assertEnabled(snapshot, service);
  else if (snapshot.enabled[service] === false) assertEnabled(snapshot, service);

  const maxBytesBilled = Math.max(
    1,
    Math.min(
      Math.floor(intent.requestedMaxBytesBilled || snapshot.settings.bigquery_max_bytes_billed),
      snapshot.settings.bigquery_max_bytes_billed,
    ),
  );
  if (intent.dryRun) return { maxBytesBilled, snapshot };

  const assessment = assessSpend(
    {
      service,
      estimatedAud: intent.worstCaseAud,
      spentTodayAud: snapshot.spentTodayAud,
      spentThisMonthAud: snapshot.spentThisMonthAud,
    },
    snapshot.settings,
  );
  if (assessment.verdict === "require_approval") {
    throw cloudError("human_approval_required", "policy", service, { providerMessage: assessment.reason });
  }
  if (assessment.verdict === "deny") {
    throw cloudError("budget_exhausted", "policy", service, { providerMessage: assessment.reason });
  }
  return { maxBytesBilled, snapshot };
}

/** Gate for object writes: kill switch plus the stored-volume ceiling. */
export async function enforceStorageUpload(sizeBytes: number): Promise<BudgetSnapshot> {
  const snapshot = await currentSnapshot();
  assertEnabled(snapshot, "cloud_storage");
  const ceilingBytes = snapshot.settings.storage_ceiling_gb * GIB;
  if (snapshot.storedBytes + Math.max(0, sizeBytes) > ceilingBytes) {
    throw cloudError("budget_exhausted", "policy", "cloud_storage", {
      providerMessage:
        `Upload of ${Math.round(sizeBytes / 1024)} KiB would exceed the ` +
        `${snapshot.settings.storage_ceiling_gb} GB Atlas storage ceiling.`,
    });
  }
  return snapshot;
}

/** Gate for object reads: no new bytes, but the kill switch still applies. */
export async function enforceStorageRead(): Promise<BudgetSnapshot> {
  const snapshot = await currentSnapshot();
  assertEnabled(snapshot, "cloud_storage");
  return snapshot;
}
