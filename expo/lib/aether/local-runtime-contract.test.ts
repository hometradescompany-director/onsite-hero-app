import { expect, test } from "bun:test";
import { parseObservation } from "./local-runtime-contract";

const good = {
  contract: "aether.local-runtime/v1",
  operation: "runtime",
  status: "observed",
  payload: { node: "26.3.1" },
  receipt: "663f0b10-95a6-4126-a655-213e2ccf0c5f",
  observedAt: "2027-01-02T00:00:00Z",
};

test("accepts a correctly scoped observation", () => {
  expect(parseObservation(JSON.stringify(good), "runtime").payload.node).toBe("26.3.1");
});

test("rejects unrelated, malformed and unreceipted responses", () => {
  for (const patch of [{ contract: "other" }, { operation: "hermes-map" }, { status: "simulated" }, { receipt: null }, { payload: [] }, { observedAt: "invalid" }]) {
    expect(() => parseObservation(JSON.stringify({ ...good, ...patch }), "runtime")).toThrow();
  }
});

test("preserves explicit unavailability", () => {
  expect(parseObservation(JSON.stringify({ ...good, status: "unavailable" }), "runtime").status).toBe("unavailable");
});
