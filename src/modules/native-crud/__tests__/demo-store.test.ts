import { describe, expect, it } from "vitest";
import { demoReducer, parseStored, validateDraft, TITLE_MAX, NOTE_MAX } from "../demo-store";

const rec = (id: string, title = "T") => ({ id, title, note: "", updatedAt: "2026-12-07T00:00:00Z" });

describe("native-crud synthetic store", () => {
  it("creates, updates and deletes", () => {
    let s = demoReducer([], { type: "create", record: rec("a", "  Alpha ") });
    expect(s[0]!.title).toBe("Alpha");
    s = demoReducer(s, { type: "update", id: "a", title: "Beta", note: "n", at: "x" });
    expect(s[0]).toMatchObject({ title: "Beta", note: "n", updatedAt: "x" });
    expect(demoReducer(s, { type: "delete", id: "a" })).toEqual([]);
  });
  it("rejects empty or oversized input", () => {
    expect(validateDraft("  ", "")).toContain("Title is required.");
    expect(validateDraft("x".repeat(TITLE_MAX + 1), "")).toHaveLength(1);
    expect(validateDraft("ok", "x".repeat(NOTE_MAX + 1))).toHaveLength(1);
    expect(demoReducer([], { type: "create", record: rec("a", "") })).toEqual([]);
    const s = [rec("a", "Keep")];
    expect(demoReducer(s, { type: "update", id: "a", title: "", note: "", at: "x" })).toEqual(s);
  });
  it("ignores duplicate ids and unknown deletes", () => {
    const s = [rec("a")];
    expect(demoReducer(s, { type: "create", record: rec("a", "Dup") })).toBe(s);
    expect(demoReducer(s, { type: "delete", id: "zz" })).toEqual(s);
  });
  it("fails closed on malformed stored state", () => {
    expect(parseStored(null)).toEqual([]);
    expect(parseStored("{bad")).toBeNull();
    expect(parseStored('{"a":1}')).toBeNull();
    expect(parseStored('[{"id":1}]')).toBeNull();
    expect(parseStored(JSON.stringify([rec("a")]))).toHaveLength(1);
  });
});
