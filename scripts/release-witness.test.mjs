import assert from "node:assert/strict";
import test from "node:test";
import { reconcile } from "./release-witness.mjs";

test("replaying the same capture preserves later observations and distinct attempts", () => {
  const first = { key: "job/1", conclusion: "failure" };
  const retry = { key: "job/2", conclusion: "success" };
  const records = reconcile([first], [first, retry]);
  assert.deepEqual(reconcile(records, [first, retry]), [first, retry]);
  assert.throws(() => reconcile(records, [{ ...first, conclusion: "success" }]), /Conflicting/);
});
