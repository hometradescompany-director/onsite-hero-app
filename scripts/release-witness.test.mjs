import assert from "node:assert/strict";
import test from "node:test";
import { checkoutEvidence, reconcile } from "./release-witness.mjs";

test("replaying the same capture preserves later observations and distinct attempts", () => {
  const first = { key: "job/1", conclusion: "failure" };
  const retry = { key: "job/2", conclusion: "success" };
  const records = reconcile([first], [first, retry]);
  assert.deepEqual(reconcile(records, [first, retry]), [first, retry]);
  assert.throws(() => reconcile(records, [{ ...first, conclusion: "success" }]), /Conflicting/);
});

test("extracts only the checkout observation and numeric suite evidence", () => {
  const sha = "addf37714c635793bdad5e0319c4c9cfbbc67f50";
  const log = ["2026-12-19T03:56:25Z [command]/usr/bin/git log -1 --format=%H",
    "2026-12-19T03:56:25Z " + sha, "2026-12-19T03:56:48Z Tests 805 passed (805)",
    "ERROR: Coverage for lines (88.48%) does not meet global threshold (89%)"].join("\n");
  assert.deepEqual(checkoutEvidence(log), { checkout: sha, passed: 805, total: 805, lineCoverage: 88.48, threshold: 89 });
  assert.equal(checkoutEvidence(sha).checkout, null);
});
