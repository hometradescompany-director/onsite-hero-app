import { describe, expect, it } from "vitest";
import { canSendWorkspace, companionHistorySession, newWorkspaceSession } from "./workspace-state";

describe("Native CRUD conversation boundaries", () => {
  it("keeps new sessions isolated without copying a companion history context", () => {
    const first = newWorkspaceSession("one", "socrates", "First");
    const second = newWorkspaceSession("two", "socrates", "Second");
    expect(first.context).toEqual({ kind: "native-crud", id: "one" });
    expect(second.context).toEqual({ kind: "native-crud", id: "two" });
    expect(first.messages).not.toBe(second.messages);
  });
  it("resumes only the existing general companion scope", () => {
    expect(companionHistorySession("socrates", "History").context).toBeNull();
  });
  const ready = {
    signedIn: true,
    staff: true,
    loadingHistory: false,
    status: "ready",
    text: "Review this contract",
  };
  it("allows an authenticated staff prompt", () => expect(canSendWorkspace(ready)).toBe(true));
  it.each([
    { signedIn: false },
    { staff: false },
    { loadingHistory: true },
    { status: "submitted" },
    { status: "streaming" },
    { text: "   " },
  ])("refuses unsafe or unavailable sends: %j", (change) => {
    expect(canSendWorkspace({ ...ready, ...change })).toBe(false);
  });
});
