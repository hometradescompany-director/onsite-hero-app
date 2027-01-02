// Read-only recommendation policy. A suggestion never conveys execution authority.
export const ENGINEERING_OWNER = "hometradescompany-director";
export const ENGINEERING_PAGE_SIZE = 50;
export const ENGINEERING_MAX_PAGE = 20;
export type EngineeringPR = {
  repository: string;
  number: number;
  title: string;
  draft: boolean | null;
  updatedAt: string;
  url: string;
};
export type EngineeringEvidence = {
  head: string;
  state: string;
  draft: boolean | null;
  mergeable: boolean | null;
  checks: "failure" | "pending" | "success" | "unknown";
};
const object = (v: unknown): Record<string, unknown> | null =>
  v !== null && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
export function parseEngineeringRepository(value: unknown): string | null {
  return typeof value === "string" &&
    new RegExp("^" + ENGINEERING_OWNER + "/[A-Za-z0-9_.-]{1,100}$").test(value) &&
    !value.endsWith("/.") &&
    !value.endsWith("/..")
    ? value
    : null;
}
export function parseEngineeringSearch(value: unknown) {
  const data = object(value);
  if (
    !data ||
    !Array.isArray(data.items) ||
    data.items.length > ENGINEERING_PAGE_SIZE ||
    !Number.isSafeInteger(data.total_count) ||
    Number(data.total_count) < 0 ||
    typeof data.incomplete_results !== "boolean"
  )
    throw new Error("Invalid GitHub search result.");
  const items: EngineeringPR[] = [];
  const seen = new Set<string>();
  for (const item of data.items) {
    const row = object(item);
    const repository =
      typeof row?.repository_url === "string" &&
      row.repository_url.startsWith("https://api.github.com/repos/")
        ? parseEngineeringRepository(
            row.repository_url.slice("https://api.github.com/repos/".length),
          )
        : null;
    if (
      !row ||
      !repository ||
      !object(row.pull_request) ||
      row.state !== "open" ||
      !Number.isSafeInteger(row.number) ||
      Number(row.number) < 1 ||
      typeof row.title !== "string" ||
      typeof row.updated_at !== "string" ||
      !Number.isFinite(Date.parse(row.updated_at))
    )
      throw new Error("Invalid or out-of-scope GitHub PR.");
    const number = Number(row.number),
      key = repository + "#" + number;
    if (seen.has(key)) throw new Error("Duplicate GitHub PR in page.");
    seen.add(key);
    items.push({
      repository,
      number,
      title: row.title.slice(0, 256),
      updatedAt: row.updated_at,
      draft: typeof row.draft === "boolean" ? row.draft : null,
      url: "https://github.com/" + repository + "/pull/" + number,
    });
  }
  return { items, total: Number(data.total_count), incomplete: data.incomplete_results };
}
export function recommendEngineeringWork(e: EngineeringEvidence): string[] {
  if (e.state !== "open") return ["This PR is no longer open. Refresh the backlog."];
  if (e.draft === true)
    return [
      "Review the draft scope and outstanding acceptance tests.",
      "Keep draft until its author confirms readiness.",
    ];
  if (e.mergeable === false)
    return [
      "Inspect merge conflicts and reconcile against the current base.",
      "Reobserve the new head before testing.",
    ];
  if (e.checks === "failure")
    return [
      "Inspect failing check logs for this exact head.",
      "Fix the smallest root cause, then rerun the relevant checks.",
    ];
  if (e.checks === "pending")
    return ["Wait for current checks to finish; investigate stalled checks if needed."];
  if (e.checks !== "success" || e.mergeable !== true || e.draft !== false)
    return [
      "Obtain missing CI, mergeability or draft evidence before deciding.",
      "Inspect required checks and review threads.",
    ];
  return [
    "Review the exact diff, unresolved threads and branch protection.",
    "Request owner review of the current head; observed checks are not merge authority.",
  ];
}
export function parseEngineeringDetail(
  value: unknown,
  repository: string,
  number: number,
): EngineeringEvidence {
  const row = object(value),
    base = object(row?.base),
    baseRepo = object(base?.repo),
    head = object(row?.head);
  if (
    !row ||
    row.number !== number ||
    baseRepo?.full_name !== repository ||
    typeof head?.sha !== "string" ||
    !/^[a-f0-9]{40}$/.test(head.sha) ||
    typeof row.state !== "string"
  )
    throw new Error("Invalid GitHub PR detail.");
  return {
    head: head.sha,
    state: row.state,
    draft: typeof row.draft === "boolean" ? row.draft : null,
    mergeable: typeof row.mergeable === "boolean" ? row.mergeable : null,
    checks: "unknown",
  };
}
export function readEngineeringChecks(value: unknown): EngineeringEvidence["checks"] {
  const body = object(value);
  if (
    !body ||
    !Array.isArray(body.check_runs) ||
    !Number.isSafeInteger(body.total_count) ||
    body.total_count !== body.check_runs.length ||
    body.check_runs.length === 0
  )
    return "unknown";
  const runs = body.check_runs.map(object);
  if (runs.some((r) => !r || typeof r.status !== "string")) return "unknown";
  if (
    runs.some(
      (r) =>
        r?.status === "completed" &&
        ["failure", "cancelled", "timed_out", "action_required", "startup_failure"].includes(
          String(r.conclusion),
        ),
    )
  )
    return "failure";
  if (runs.some((r) => r?.status !== "completed")) return "pending";
  return runs.every((r) => r?.conclusion === "success") ? "success" : "unknown";
}
