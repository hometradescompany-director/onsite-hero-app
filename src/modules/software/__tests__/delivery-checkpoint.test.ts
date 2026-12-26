import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  extractCheckpointFromIssueBody,
  parseDeliveryChecklist,
  parseDeliveryCheckpoint,
  projectDeliveryQueue,
  type DeliveryCheckpoint,
  type DeliveryObservation,
} from "../delivery-checkpoint";

const fixture = readFileSync(
  new URL("../__fixtures__/issue-254-observed-2026-12-07.md", import.meta.url),
  "utf8",
);

const OBS: DeliveryObservation = {
  source: "https://github.com/hometradescompany-director/atlas/issues/254",
  witness: "GitHub CLI read of the canonical issue body",
  observedAt: "2026-12-07T01:20:00Z",
};
const NOW = "2026-12-07T02:00:00Z";

function observed(): DeliveryCheckpoint {
  const r = extractCheckpointFromIssueBody(fixture);
  if (!r.ok) throw new Error(r.detail);
  return r.value;
}

const SHA_A = "a".repeat(40);
const SHA_B = "b".repeat(40);
function raw(over: Record<string, unknown> = {}) {
  return {
    schema: "production-delivery-checkpoint/v1",
    updatedAtBrisbane: "2026-11-27T21:23:44.000+10:00",
    productStatus: "not delivered",
    currentTaskId: "t1",
    currentTaskTitle: "Task one",
    state: "queued",
    owner: "o",
    workingBranch: "b",
    lastTestedCommit: SHA_A,
    nextAction: "go",
    taskStates: { t1: "queued", t2: "verified-in-user-path" },
    activeRun: {
      provider: "p",
      branch: "b",
      pullRequest: 1,
      headCommit: SHA_A,
      mergedCommit: SHA_B,
      status: "ok",
    },
    ...over,
  };
}

describe("delivery checkpoint parsing (fail closed)", () => {
  it("parses the real observed issue checkpoint", () => {
    const cp = observed();
    expect(cp.currentTaskId).toBe("planning-tasks-milestones");
    expect(Object.keys(cp.taskStates)).toHaveLength(31);
    expect(cp.blockers.length).toBeGreaterThan(0);
  });

  it.each([
    ["not an object", null, "not_an_object"],
    ["wrong schema", raw({ schema: "v2" }), "schema_mismatch"],
    ["bad timestamp", raw({ updatedAtBrisbane: "yesterday" }), "invalid_timestamp"],
    ["short commit", raw({ lastTestedCommit: "abc123" }), "invalid_commit"],
    ["unknown task state", raw({ taskStates: { t1: "done" } }), "unknown_state"],
    ["unknown current task", raw({ currentTaskId: "zzz" }), "unknown_current_task"],
    ["state disagreement", raw({ state: "verified-in-user-path" }), "current_state_disagrees"],
    ["missing field", raw({ nextAction: " " }), "missing_field"],
    [
      "bad merged commit",
      raw({
        activeRun: {
          provider: "p",
          branch: "b",
          headCommit: SHA_A,
          mergedCommit: "x",
          status: "s",
        },
      }),
      "invalid_commit",
    ],
  ])("rejects %s", (_n, input, code) => {
    const r = parseDeliveryCheckpoint(input);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.code).toBe(code);
  });

  it("rejects missing markers and malformed JSON", () => {
    expect(extractCheckpointFromIssueBody("nothing")).toMatchObject({
      ok: false,
      code: "markers_missing",
    });
    const bad = "<!-- DELIVERY_STATE_START -->\n```json\n{oops\n```\n<!-- DELIVERY_STATE_END -->";
    expect(extractCheckpointFromIssueBody(bad)).toMatchObject({ ok: false, code: "invalid_json" });
  });

  it("parses the checklist and ignores duplicate ids", () => {
    const items = parseDeliveryChecklist(
      "- [x] A (`a`)\n- [ ] B (`b`)\n- [ ] dup (`a`)\n- [ ] no id",
    );
    expect(items).toEqual([
      { id: "a", title: "A", checked: true },
      { id: "b", title: "B", checked: false },
    ]);
  });
});

describe("delivery queue projection", () => {
  it("projects the observed checkpoint without claiming delivery", () => {
    const r = projectDeliveryQueue(observed(), OBS, {
      checklist: parseDeliveryChecklist(fixture),
      now: NOW,
    });
    if (!r.ok) throw new Error(r.detail);
    const p = r.value;
    expect(p.counts.total).toBe(31);
    expect(p.currentTask.id).toBe("planning-tasks-milestones");
    expect(p.productDeliverable).toBe(false);
    expect(p.tasks[0].id).toBe("runnable-forge-worlds");
    expect(p.tasks[0].standing).toBe("delivered");
    expect(p.counts.delivered).toBe(3);
    expect(p.findings).toEqual([]);
  });

  it("is deterministic for identical inputs", () => {
    const opts = { checklist: parseDeliveryChecklist(fixture), now: NOW };
    expect(JSON.stringify(projectDeliveryQueue(observed(), OBS, opts))).toBe(
      JSON.stringify(projectDeliveryQueue(observed(), OBS, opts)),
    );
  });

  it("never promotes a ticked box that lacks verification", () => {
    const cp = observed();
    const checklist = parseDeliveryChecklist(fixture).map((c) =>
      c.id === "planning-tasks-milestones" ? { ...c, checked: true } : c,
    );
    const r = projectDeliveryQueue(cp, OBS, { checklist, now: NOW });
    if (!r.ok) throw new Error(r.detail);
    const row = r.value.tasks.find((t) => t.id === "planning-tasks-milestones")!;
    expect(row.standing).toBe("implemented");
    expect(r.value.findings).toContainEqual(
      expect.objectContaining({
        code: "checked_without_verification",
        taskId: "planning-tasks-milestones",
      }),
    );
  });

  it("flags checklist tasks absent from the checkpoint as unknown, not queued", () => {
    const checklist = [
      ...parseDeliveryChecklist(fixture),
      { id: "ghost", title: "Ghost", checked: false },
    ];
    const r = projectDeliveryQueue(observed(), OBS, { checklist, now: NOW });
    if (!r.ok) throw new Error(r.detail);
    expect(r.value.findings).toContainEqual(
      expect.objectContaining({ code: "checklist_task_missing_from_checkpoint", taskId: "ghost" }),
    );
    expect(r.value.tasks.some((t) => t.id === "ghost")).toBe(false);
  });

  it("marks stale observations and rejects unattributed ones", () => {
    const stale = projectDeliveryQueue(observed(), OBS, { now: "2026-12-20T00:00:00Z" });
    if (!stale.ok) throw new Error(stale.detail);
    expect(stale.value.findings.map((f) => f.code)).toContain("stale_observation");
    expect(projectDeliveryQueue(observed(), { ...OBS, witness: "" }, { now: NOW })).toMatchObject({
      ok: false,
      code: "missing_field",
    });
    expect(projectDeliveryQueue(observed(), OBS, { now: "garbage" })).toMatchObject({ ok: false });
  });

  it("is deliverable only when every task is verified and consistent", () => {
    const done = parseDeliveryCheckpoint(
      raw({
        state: "verified-in-user-path",
        taskStates: { t1: "verified-in-user-path", t2: "verified-in-user-path" },
        activeRun: { provider: "p", branch: "b", headCommit: SHA_A, status: "ok" },
      }),
    );
    if (!done.ok) throw new Error(done.detail);
    const r = projectDeliveryQueue(done.value, OBS, { now: NOW });
    if (!r.ok) throw new Error(r.detail);
    expect(r.value.productDeliverable).toBe(true);
    const partial = parseDeliveryCheckpoint(raw({ productStatus: "complete" }));
    if (!partial.ok) throw new Error(partial.detail);
    const p = projectDeliveryQueue(partial.value, OBS, { now: NOW });
    if (!p.ok) throw new Error(p.detail);
    expect(p.value.findings.map((f) => f.code)).toContain("complete_claim_with_open_tasks");
    expect(p.value.productDeliverable).toBe(false);
  });
});
