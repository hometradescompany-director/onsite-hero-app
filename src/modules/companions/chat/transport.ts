import { DefaultChatTransport } from "ai";
import type { CompanionContext } from "../integration";

export interface CompanionTransportOptions {
  personaSlug: string;
  context: CompanionContext;
  workspace?: "native-crud";
  getToken: () => Promise<string | undefined>;
}

/** Shared companion stream transport; the internal workspace never sends anonymously. */
export function companionTransport(options: CompanionTransportOptions) {
  return new DefaultChatTransport({
    api: "/api/chat",
    body: {
      personaSlug: options.personaSlug,
      context: options.context,
      ...(options.workspace ? { workspace: options.workspace } : {}),
    },
    headers: async (): Promise<Record<string, string>> => {
      const token = await options.getToken();
      if (options.workspace && !token)
        throw new Error("Sign in before sending a workspace message.");
      return {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.workspace ? { "X-Atlas-Workspace": options.workspace } : {}),
      };
    },
  });
}
