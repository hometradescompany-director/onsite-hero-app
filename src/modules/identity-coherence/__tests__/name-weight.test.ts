import assert from "node:assert/strict";
import { test } from "vitest";
import { assessNameWeight, type NameWeightInput, type NameObservation } from "../name-weight";

const name = {
  identityRef: "entity-1",
  labelRef: "label-1",
  label: "Café",
  kind: "contextual" as const,
  scope: "house-a",
  validFrom: 0,
};
const observation: NameObservation = {
  identityRef: name.identityRef,
  labelRef: name.labelRef,
  scope: name.scope,
  observedAt: 80,
  sourceRef: "source-a",
  evidenceRef: "receipt-a",
  finding: "supports",
};
const second = { ...observation, sourceRef: "source-b", evidenceRef: "receipt-b" };
const input: NameWeightInput = {
  name,
  observations: [observation, second],
  otherNames: [],
  asOf: 100,
  maxAgeMs: 50,
};

test("corroboration moves a label from light to on-weight without authority", () => {
  assert.equal(assessNameWeight({ ...input, observations: [observation] }).weight, "light");
  const result = assessNameWeight(input);
  assert.equal(result.weight, "on_weight");
  assert.equal(result.identityRef, name.identityRef);
  assert.equal(result.authorityGrant, "none");
  assert.equal(result.incubation.allowed, true);
  assert.equal(result.discovery?.allowed, true);
  assert.equal(result.witnessPersistence, "not_confirmed");
});

test("duplicate, stale, future and unrelated observations cannot harden a name", () => {
  const result = assessNameWeight({
    ...input,
    observations: [
      observation,
      { ...observation },
      { ...second, observedAt: 10 },
      { ...second, observedAt: 101 },
      { ...second, scope: "other" },
      { ...second, identityRef: "entity-2" },
      { ...second, evidenceRef: observation.evidenceRef },
    ],
  });
  assert.equal(result.weight, "light");
  assert.equal(assessNameWeight({ ...input, asOf: 200 }).weight, "light");
});

test("collision and contradictory evidence overload only the scoped label", () => {
  const other = {
    ...name,
    identityRef: "entity-2",
    labelRef: "label-2",
    label: "Cafe\u0301",
  };
  const collision = assessNameWeight({ ...input, otherNames: [other] });
  assert.equal(collision.weight, "overweight");
  assert.equal(collision.incubation.allowed, true);
  assert.match(collision.incubation.reason, /challenge/);
  assert.equal(collision.discovery, null);
  assert.deepEqual(collision.collisionLabelRefs, ["label-2"]);
  assert.equal(
    assessNameWeight({ ...input, otherNames: [{ ...other, scope: "house-b" }] }).weight,
    "on_weight",
  );
  assert.equal(
    assessNameWeight({
      ...input,
      observations: [observation, { ...second, finding: "contradicts" }],
    }).weight,
    "overweight",
  );
});

test("expiry and supersession preserve prior observations without automatic renaming", () => {
  const expired = { ...name, validUntil: 90 };
  assert.equal(assessNameWeight({ ...input, name: expired }).weight, "light");
  assert.equal(assessNameWeight({ ...input, name: expired, asOf: 85 }).weight, "on_weight");
  assert.equal(name.label, "Café");
  assert.throws(() => assessNameWeight({ ...input, maxAgeMs: 0 }));
});

test("official source-managed labels stay outside contextual name weight", () => {
  const result = assessNameWeight({ ...input, name: { ...name, kind: "official" } });
  assert.equal(result.weight, null);
  assert.deepEqual(result.reasons, ["authority_managed_label"]);
});
