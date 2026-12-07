import type { UIMessage } from "ai";
import type { CompanionContext } from "@/modules/companions/integration";

export interface WorkspaceSession {
  id: string;
  personaSlug: string;
  title: string;
  context: CompanionContext;
  messages: UIMessage[];
  storedThreadId?: string;
}

/** New-session identity is visit-local; existing companion storage owns completed exchanges. */
export function newWorkspaceSession(
  id: string,
  personaSlug: string,
  title: string,
): WorkspaceSession {
  return { id, personaSlug, title, context: { kind: "native-crud", id }, messages: [] };
}

/** General history uses the exact existing user + persona + null-context thread. */
export function companionHistorySession(personaSlug: string, title: string): WorkspaceSession {
  return { id: `history-${personaSlug}`, personaSlug, title, context: null, messages: [] };
}

/** Retain unsaved drafts without duplicating a resumed canonical context. */
export function mergeSavedSessions(
  local: WorkspaceSession[],
  threads: { id: string; persona_slug: string; context_id: string; title: string | null }[],
): WorkspaceSession[] {
  const saved = threads.map((thread) => {
    const draft = local.find((session) =>
      session.context?.kind === "native-crud" &&
      session.context.id === thread.context_id && session.personaSlug === thread.persona_slug,
    );
    return {
      ...newWorkspaceSession(thread.context_id, thread.persona_slug, draft?.title ?? thread.title ?? "Conversation"),
      messages: draft?.messages ?? [],
      storedThreadId: thread.id,
    };
  });
  return [...local.filter((session) => !saved.some((entry) => entry.id === session.id)), ...saved];
}

export function canSendWorkspace(input: {
  signedIn: boolean;
  staff: boolean;
  loadingHistory: boolean;
  status: string;
  text: string;
}) {
  return (
    input.signedIn &&
    input.staff &&
    !input.loadingHistory &&
    input.status !== "submitted" &&
    input.status !== "streaming" &&
    Boolean(input.text.trim())
  );
}
