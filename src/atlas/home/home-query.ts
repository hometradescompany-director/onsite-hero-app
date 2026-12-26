// Browser cache rules for the Atlas overview read. The server decides access;
// these rules only stop one account's projection outliving that decision.
import type { QueryClient } from "@tanstack/react-query";

export const ATLAS_HOME_QUERY_ROOT = "atlas-home";

/** Re-ask the server while the tab is visible, so a removed permission cannot stay on screen. */
export const ATLAS_HOME_REVALIDATE_MS = 60_000;

export function atlasHomeQueryKey(userId: string | undefined) {
  return [ATLAS_HOME_QUERY_ROOT, userId] as const;
}

/** Never cached past unmount, re-read on mount and focus, never read from a hidden tab. */
export const ATLAS_HOME_QUERY_POLICY = {
  retry: false,
  gcTime: 0,
  staleTime: 0,
  refetchOnMount: "always",
  refetchOnWindowFocus: "always",
  refetchInterval: ATLAS_HOME_REVALIDATE_MS,
  refetchIntervalInBackground: false,
} as const;

/** Cancel and drop every overview entry that does not belong to the current account. */
export function forgetOtherAtlasHomes(client: QueryClient, currentUserId: string | undefined): void {
  const stale = (key: readonly unknown[]) => key[0] === ATLAS_HOME_QUERY_ROOT && (!currentUserId || key[1] !== currentUserId);
  void client.cancelQueries({ predicate: (q) => stale(q.queryKey) });
  client.removeQueries({ predicate: (q) => stale(q.queryKey) });
}

/** The model to render, or null. A refusal hides data the cache still holds. */
export function visibleAtlasHome<T>(
  userId: string | undefined,
  query: { isError: boolean; data: T | undefined },
): T | null {
  if (!userId || query.isError || query.data === undefined || query.data === null) return null;
  return query.data;
}
