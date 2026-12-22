// Production delivery queue — derived, pure, fail-closed projection.
//
// GitHub (issue #254) owns code-work state. Atlas does not keep a second
// scheduler or progress ledger: it parses an *observed copy* of the canonical
// checkpoint, attaches the provenance of that observation, and projects it.
// Nothing here fetches, writes, or marks a task complete. A task is only
// "delivered" when its recorded state says it was verified in a user path;
// a ticked checkbox, a merged commit or a green workflow never promotes it.

export const DELIVERY_CHECKPOINT_SCHEMA = "production-delivery-checkpoint/v1" as const;

export const TASK_STATES = [
  "queued",
  "in-progress",
  "implemented-not-connected",
  "connected-awaiting-verification",
  "verified-in-user-path",
  "blocked",
] as const;
export type DeliveryTaskState = (typeof TASK_STATES)[number];

export interface DeliveryActiveRun {
  provider: string;
  branch: string;
  pullRequest: number | null;
  headCommit: string;
  mergedCommit: string | null;
  status: string;
}

export interface DeliveryCheckpoint {
  schema: typeof DELIVERY_CHECKPOINT_SCHEMA;
  updatedAt: string;
  productStatus: string;
  currentTaskId: string;
  currentTaskTitle: string;
  state: DeliveryTaskState;
  owner: string;
  workingBranch: string;
  lastTestedCommit: string;
  nextAction: string;
  blockers: readonly string[];
  taskStates: Readonly<Record<string, DeliveryTaskState>>;
  activeRun: DeliveryActiveRun;
}

export interface ChecklistItem {
  id: string;
  title: string;
  checked: boolean;
}

export type CheckpointRejectionCode =
  | "not_an_object"
  | "schema_mismatch"
  | "missing_field"
  | "invalid_timestamp"
  | "invalid_commit"
  | "unknown_state"
  | "unknown_current_task"
  | "current_state_disagrees"
  | "markers_missing"
  | "invalid_json";

export interface CheckpointRejection {
  ok: false;
  code: CheckpointRejectionCode;
  detail: string;
}

export type ParseResult<T> = { ok: true; value: T } | CheckpointRejection;

const SHA = /^[0-9a-f]{40}$/;
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

const reject = (code: CheckpointRejectionCode, detail: string): CheckpointRejection => ({
  ok: false,
  code,
  detail,
});
const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const isState = (v: unknown): v is DeliveryTaskState =>
  typeof v === "string" && (TASK_STATES as readonly string[]).includes(v);
const nonEmpty = (v: unknown): v is string => typeof v === "string" && v.trim().length > 0;

/** Parse an observed checkpoint object. Any structural doubt rejects the whole observation. */
export function parseDeliveryCheckpoint(raw: unknown): ParseResult<DeliveryCheckpoint> {
  if (!isRecord(raw)) return reject("not_an_object", "Checkpoint must be a JSON object.");
  if (raw.schema !== DELIVERY_CHECKPOINT_SCHEMA) {
    return reject("schema_mismatch", `Expected schema ${DELIVERY_CHECKPOINT_SCHEMA}.`);
  }
  for (const key of [
    "productStatus",
    "currentTaskId",
    "currentTaskTitle",
    "owner",
    "workingBranch",
    "nextAction",
  ]) {
    if (!nonEmpty(raw[key])) return reject("missing_field", `Field "${key}" is required.`);
  }
  const updatedAt = raw.updatedAtBrisbane;
  if (!nonEmpty(updatedAt) || !ISO.test(updatedAt) || Number.isNaN(Date.parse(updatedAt))) {
    return reject(
      "invalid_timestamp",
      "updatedAtBrisbane must be an ISO-8601 timestamp with offset.",
    );
  }
  if (!isState(raw.state))
    return reject("unknown_state", `Unknown current state: ${String(raw.state)}.`);
  if (typeof raw.lastTestedCommit !== "string" || !SHA.test(raw.lastTestedCommit)) {
    return reject("invalid_commit", "lastTestedCommit must be a 40-character lowercase SHA.");
  }
  if (!isRecord(raw.taskStates) || Object.keys(raw.taskStates).length === 0) {
    return reject("missing_field", "taskStates must be a non-empty object.");
  }
  const taskStates: Record<string, DeliveryTaskState> = {};
  for (const [id, state] of Object.entries(raw.taskStates)) {
    if (!isState(state))
      return reject("unknown_state", `Task ${id} has unknown state: ${String(state)}.`);
    taskStates[id] = state;
  }
  const currentId = raw.currentTaskId as string;
  if (!(currentId in taskStates)) {
    return reject("unknown_current_task", `currentTaskId ${currentId} is absent from taskStates.`);
  }
  if (taskStates[currentId] !== raw.state) {
    return reject(
      "current_state_disagrees",
      `State ${String(raw.state)} disagrees with taskStates[${currentId}] = ${taskStates[currentId]}.`,
    );
  }

  const run = raw.activeRun;
  if (!isRecord(run)) return reject("missing_field", "activeRun is required.");
  if (typeof run.headCommit !== "string" || !SHA.test(run.headCommit)) {
    return reject("invalid_commit", "activeRun.headCommit must be a 40-character lowercase SHA.");
  }
  if (
    run.mergedCommit != null &&
    (typeof run.mergedCommit !== "string" || !SHA.test(run.mergedCommit))
  ) {
    return reject(
      "invalid_commit",
      "activeRun.mergedCommit must be a 40-character lowercase SHA when present.",
    );
  }
  for (const key of ["provider", "branch", "status"]) {
    if (!nonEmpty(run[key])) return reject("missing_field", `activeRun.${key} is required.`);
  }
  if (
    run.pullRequest != null &&
    !(Number.isInteger(run.pullRequest) && (run.pullRequest as number) > 0)
  ) {
    return reject(
      "missing_field",
      "activeRun.pullRequest must be a positive integer when present.",
    );
  }

  const blockers = Array.isArray(
    (raw.lastRunEvidence as Record<string, unknown> | undefined)?.blockers,
  )
    ? ((raw.lastRunEvidence as Record<string, unknown>).blockers as unknown[]).filter(nonEmpty)
    : [];

  return {
    ok: true,
    value: {
      schema: DELIVERY_CHECKPOINT_SCHEMA,
      updatedAt,
      productStatus: raw.productStatus as string,
      currentTaskId: currentId,
      currentTaskTitle: raw.currentTaskTitle as string,
      state: raw.state,
      owner: raw.owner as string,
      workingBranch: raw.workingBranch as string,
      lastTestedCommit: raw.lastTestedCommit,
      nextAction: raw.nextAction as string,
      blockers,
      taskStates,
      activeRun: {
        provider: run.provider as string,
        branch: run.branch as string,
        pullRequest: (run.pullRequest as number | null | undefined) ?? null,
        headCommit: run.headCommit,
        mergedCommit: (run.mergedCommit as string | null | undefined) ?? null,
        status: run.status as string,
      },
    },
  };
}

const MARKER_START = "<!-- DELIVERY_STATE_START -->";
const MARKER_END = "<!-- DELIVERY_STATE_END -->";

/** Extract and parse the fenced JSON checkpoint between the canonical markers. */
export function extractCheckpointFromIssueBody(body: string): ParseResult<DeliveryCheckpoint> {
  const start = body.indexOf(MARKER_START);
  const end = body.indexOf(MARKER_END);
  if (start < 0 || end < 0 || end < start) {
    return reject("markers_missing", "DELIVERY_STATE markers were not found in order.");
  }
  const block = body.slice(start + MARKER_START.length, end);
  const fenced = /```json\s*\n([\s\S]*?)\n```/.exec(block);
  if (!fenced)
    return reject("markers_missing", "No fenced JSON block between the DELIVERY_STATE markers.");
  let parsed: unknown;
  try {
    parsed = JSON.parse(fenced[1]);
  } catch (error) {
    return reject("invalid_json", error instanceof Error ? error.message : "Unparseable JSON.");
  }
  return parseDeliveryCheckpoint(parsed);
}

/** Parse `- [x] Title (`task-id`)` checklist lines. Lines without a task id are ignored. */
export function parseDeliveryChecklist(body: string): ChecklistItem[] {
  const items: ChecklistItem[] = [];
  const seen = new Set<string>();
  for (const line of body.split(/\r?\n/)) {
    const m = /^\s*[-*]\s+\[([ xX])\]\s+(.+?)\s+\(`([a-z0-9][a-z0-9-]*)`\)\s*$/.exec(line);
    if (!m || seen.has(m[3])) continue;
    seen.add(m[3]);
    items.push({ id: m[3], title: m[2], checked: m[1].toLowerCase() === "x" });
  }
  return items;
}

// ---------------------------------------------------------------------------
// Observation provenance
// ---------------------------------------------------------------------------

export interface DeliveryObservation {
  /** Canonical owner of the work state, e.g. the GitHub issue URL. */
  source: string;
  /** Who or what read it, and how. Required: an unattributed copy is not an observation. */
  witness: string;
  observedAt: string;
}

export type DeliveryFindingCode =
  | "checked_without_verification"
  | "verified_but_unchecked"
  | "checkpoint_task_not_on_checklist"
  | "checklist_task_missing_from_checkpoint"
  | "merged_commit_equals_head_unverified"
  | "complete_claim_with_open_tasks"
  | "stale_observation"
  | "current_task_not_ready";

export interface DeliveryFinding {
  code: DeliveryFindingCode;
  taskId: string | null;
  detail: string;
}

export type DeliveryStanding =
  "delivered" | "connected" | "implemented" | "in_progress" | "queued" | "blocked";

export interface DeliveryTaskRow {
  id: string;
  title: string | null;
  state: DeliveryTaskState;
  standing: DeliveryStanding;
  checklistChecked: boolean | null;
  isCurrent: boolean;
  /** Dependency-free ordering key: position on the canonical checklist, else after it. */
  order: number;
}

export interface DeliveryProjection {
  observation: DeliveryObservation;
  currentTask: { id: string; title: string; state: DeliveryTaskState; nextAction: string };
  source: {
    branch: string;
    pullRequest: number | null;
    headCommit: string;
    lastTestedCommit: string;
    mergedCommit: string | null;
    runStatus: string;
  };
  blockers: readonly string[];
  counts: Record<DeliveryStanding, number> & { total: number };
  tasks: DeliveryTaskRow[];
  findings: DeliveryFinding[];
  /** True only when every task is verified in a user path and there are no findings. */
  productDeliverable: boolean;
  noClaims: readonly string[];
}

const STANDING: Record<DeliveryTaskState, DeliveryStanding> = {
  blocked: "blocked",
  queued: "queued",
  "in-progress": "in_progress",
  "implemented-not-connected": "implemented",
  "connected-awaiting-verification": "connected",
  "verified-in-user-path": "delivered",
};

export const DELIVERY_NO_CLAIMS = [
  "Atlas does not schedule, run or complete work; GitHub owns code-work state.",
  "A ticked checklist box, merged PR or green workflow does not mark a task delivered.",
  "This projection is an observed copy; it is stale the moment the source changes.",
  "No hosted, production or runtime connection is implied by any state below 'delivered'.",
] as const;

/** Default staleness window for an observed copy, in milliseconds (48h). */
export const DEFAULT_STALE_AFTER_MS = 48 * 60 * 60 * 1000;

export interface ProjectOptions {
  checklist?: readonly ChecklistItem[];
  /** Evaluation instant; injected so the projection is deterministic and replayable. */
  now: string;
  staleAfterMs?: number;
}

export function projectDeliveryQueue(
  checkpoint: DeliveryCheckpoint,
  observation: DeliveryObservation,
  options: ProjectOptions,
): ParseResult<DeliveryProjection> {
  if (
    !nonEmpty(observation.source) ||
    !nonEmpty(observation.witness) ||
    !ISO.test(observation.observedAt)
  ) {
    return reject(
      "missing_field",
      "An observation requires source, witness and an ISO observedAt.",
    );
  }
  const now = Date.parse(options.now);
  if (Number.isNaN(now)) return reject("invalid_timestamp", "now must be a valid ISO timestamp.");

  const checklist = options.checklist ?? [];
  const byId = new Map(checklist.map((c, i) => [c.id, { item: c, index: i }]));
  const findings: DeliveryFinding[] = [];

  const tasks: DeliveryTaskRow[] = Object.entries(checkpoint.taskStates).map(([id, state]) => {
    const entry = byId.get(id);
    return {
      id,
      title: entry?.item.title ?? null,
      state,
      standing: STANDING[state],
      checklistChecked: entry ? entry.item.checked : null,
      isCurrent: id === checkpoint.currentTaskId,
      order: entry ? entry.index : checklist.length,
    };
  });
  tasks.sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));

  if (checklist.length > 0) {
    for (const t of tasks) {
      if (t.checklistChecked === null) {
        findings.push({
          code: "checkpoint_task_not_on_checklist",
          taskId: t.id,
          detail: "Task is tracked in the checkpoint but absent from the delivery checklist.",
        });
      } else if (t.checklistChecked && t.state !== "verified-in-user-path") {
        findings.push({
          code: "checked_without_verification",
          taskId: t.id,
          detail: `Checklist is ticked but recorded state is ${t.state}; not counted as delivered.`,
        });
      } else if (!t.checklistChecked && t.state === "verified-in-user-path") {
        findings.push({
          code: "verified_but_unchecked",
          taskId: t.id,
          detail: "Recorded as verified in a user path but the checklist box is open.",
        });
      }
    }
    for (const c of checklist) {
      if (!(c.id in checkpoint.taskStates)) {
        findings.push({
          code: "checklist_task_missing_from_checkpoint",
          taskId: c.id,
          detail: "Checklist item has no recorded state; treated as unknown, not as queued.",
        });
      }
    }
  }

  const { activeRun } = checkpoint;
  if (activeRun.mergedCommit && activeRun.mergedCommit === activeRun.headCommit) {
    findings.push({
      code: "merged_commit_equals_head_unverified",
      taskId: checkpoint.currentTaskId,
      detail:
        "Merged commit equals head commit; merge identity cannot be distinguished from the tested head.",
    });
  }

  if (checkpoint.state === "blocked" && checkpoint.blockers.length === 0) {
    findings.push({
      code: "current_task_not_ready",
      taskId: checkpoint.currentTaskId,
      detail: "Current task is blocked but no blocker is recorded.",
    });
  }

  const counts = {
    delivered: 0,
    connected: 0,
    implemented: 0,
    in_progress: 0,
    queued: 0,
    blocked: 0,
    total: tasks.length,
  };
  for (const t of tasks) counts[t.standing] += 1;

  if (
    /\b(complete|delivered|shipped)\b/i.test(checkpoint.productStatus) &&
    !/\bnot\b/i.test(checkpoint.productStatus) &&
    counts.delivered < counts.total
  ) {
    findings.push({
      code: "complete_claim_with_open_tasks",
      taskId: null,
      detail: `productStatus claims completion but ${counts.total - counts.delivered} tasks are not verified in a user path.`,
    });
  }

  const observedMs = Date.parse(observation.observedAt);
  const staleAfter = options.staleAfterMs ?? DEFAULT_STALE_AFTER_MS;
  if (now - observedMs > staleAfter) {
    findings.push({
      code: "stale_observation",
      taskId: null,
      detail: `Observed copy is older than ${Math.round(staleAfter / 3_600_000)}h; re-read the canonical source before relying on it.`,
    });
  }

  return {
    ok: true,
    value: {
      observation,
      currentTask: {
        id: checkpoint.currentTaskId,
        title: checkpoint.currentTaskTitle,
        state: checkpoint.state,
        nextAction: checkpoint.nextAction,
      },
      source: {
        branch: activeRun.branch,
        pullRequest: activeRun.pullRequest,
        headCommit: activeRun.headCommit,
        lastTestedCommit: checkpoint.lastTestedCommit,
        mergedCommit: activeRun.mergedCommit,
        runStatus: activeRun.status,
      },
      blockers: checkpoint.blockers,
      counts,
      tasks,
      findings,
      productDeliverable: counts.delivered === counts.total && findings.length === 0,
      noClaims: DELIVERY_NO_CLAIMS,
    },
  };
}
