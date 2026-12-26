import { describe, expect, it, vi } from "vitest";
import { accessRequestSchema, assertAccessRequestOperator, saveAccessRequest } from "../atlas-access-request";
const input = { name: "Test visitor", email: "visitor@example.com", team: "Example team", message: "Synthetic access request", trap: "" };
const deps = () => ({ id: () => "synthetic-id", insert: vi.fn(async () => true), notify: vi.fn(async () => ({ sent: true })) });
describe("Atlas access requests", () => {
  it("saves before notifying and never grants access", async () => {
    const d = deps(); const result = await saveAccessRequest(input, d);
    expect(d.insert).toHaveBeenCalledWith({ id: "synthetic-id", name: input.name, email: input.email, team: input.team, message: input.message, spam_suspected: false });
    expect(d.insert.mock.invocationCallOrder[0]).toBeLessThan(d.notify.mock.invocationCallOrder[0]!);
    expect(result).toEqual({ ok: true });
  });
  it("refuses invalid input before any write", async () => {
    const d = deps(); await expect(saveAccessRequest({ ...input, email: "invalid" }, d)).rejects.toThrow();
    expect(d.insert).not.toHaveBeenCalled(); expect(d.notify).not.toHaveBeenCalled();
    expect(accessRequestSchema.safeParse({ ...input, message: "x".repeat(2001) }).success).toBe(false);
  });
  it("never notifies when storage fails", async () => {
    const d = deps(); d.insert.mockResolvedValue(false);
    await expect(saveAccessRequest(input, d)).rejects.toThrow("could not be saved"); expect(d.notify).not.toHaveBeenCalled();
  });
  it("stores honeypot submissions without emailing", async () => {
    const d = deps(); await saveAccessRequest({ ...input, trap: "bot" }, d);
    expect(d.insert).toHaveBeenCalledWith(expect.objectContaining({ spam_suspected: true })); expect(d.notify).not.toHaveBeenCalled();
  });
  it("retains successful submission when notification fails", async () => {
    const d = deps(); d.notify.mockRejectedValue(new Error("email unavailable"));
    await expect(saveAccessRequest(input, d)).resolves.toEqual({ ok: true });
  });
  it("requires explicit error-free operator authority", () => {
    expect(() => assertAccessRequestOperator([{ data: true, error: null }])).not.toThrow();
    for (const results of [[{ data: false, error: null }], [{ data: "true", error: null }], [{ data: true, error: "error" }], [{ data: true, error: null }, { data: null, error: "error" }]]) {
      expect(() => assertAccessRequestOperator(results)).toThrow("owners and admins");
    }
  });
});
