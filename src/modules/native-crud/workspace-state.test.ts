import { describe, expect, it } from "vitest";
import { canSendWorkspace, companionHistorySession, newWorkspaceSession, mergeSavedSessions } from "./workspace-state";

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
  it("restores the exact saved context and canonical thread after reload", () => {
    const [saved] = mergeSavedSessions([], [{ id: "thread", context_id: "session", persona_slug: "socrates", title: "Socrates" }]);
    expect(saved?.context).toEqual({ kind: "native-crud", id: "session" });
    expect(saved?.storedThreadId).toBe("thread");
  });
  it("deduplicates saved drafts and retains other unsaved sessions", () => {
    const draft = newWorkspaceSession("session", "socrates", "Draft");
    draft.messages = [{ id: "message", role: "user", parts: [{ type: "text", text: "Review" }] }];
    const merged = mergeSavedSessions([draft, newWorkspaceSession("other", "plato", "Other")], [{ id: "thread", context_id: "session", persona_slug: "socrates", title: null }]);
    expect(merged).toHaveLength(2);
    expect(merged.find((session) => session.id === "session")?.messages).toEqual(draft.messages);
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
