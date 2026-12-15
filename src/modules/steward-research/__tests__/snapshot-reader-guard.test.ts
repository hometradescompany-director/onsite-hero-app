import { describe, expect, it } from "vitest";
import { assertSnapshotReader } from "../lib/guards";

describe("preserved snapshot access", () => {
  it("allows an explicit, error-free staff result", () => {
    expect(() => assertSnapshotReader({ data: true, error: null })).not.toThrow();
  });

  it("refuses researchers and other non-staff callers", () => {
    expect(() => assertSnapshotReader({ data: false, error: null })).toThrow(/staff access/);
  });

  it("refuses when the staff check errors or is malformed", () => {
    expect(() => assertSnapshotReader({ data: true, error: { message: "boom" } })).toThrow(/staff access/);
    expect(() => assertSnapshotReader({ data: "true", error: null })).toThrow(/staff access/);
    expect(() => assertSnapshotReader({ data: null, error: null })).toThrow(/staff access/);
    expect(() => assertSnapshotReader(undefined)).toThrow(/staff access/);
  });
});
