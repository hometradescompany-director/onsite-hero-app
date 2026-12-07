import type { UIMessage } from "ai";
import type { CompanionContext } from "@/modules/companions/integration";

export interface WorkspaceSession {
  id: string;
  personaSlug: string;
  title: string;
  context: CompanionContext;
  messages: UIMessage[];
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
