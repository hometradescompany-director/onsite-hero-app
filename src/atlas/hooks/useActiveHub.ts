// Atlas — active hub selection.
//
// The hub switcher changes which industry projection the shell speaks in.
// It never changes the substrate. Persisted locally; read after hydration to
// avoid SSR mismatch.
import { useCallback, useEffect, useState } from "react";
import { DEFAULT_HUB_ID, getHub } from "../manifest";
import type { HubId } from "../types";

const KEY = "atlas.activeHub";

export function useActiveHub() {
  const [hubId, setHubId] = useState<HubId>(DEFAULT_HUB_ID);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(KEY);
      if (stored && getHub(stored)) setHubId(stored as HubId);
    } catch {
      /* storage unavailable — stay on default */
    }
  }, []);

  const select = useCallback((next: HubId) => {
    setHubId(next);
    try {
      window.localStorage.setItem(KEY, next);
    } catch {
      /* ignore */
    }
  }, []);

  return { hubId, hub: getHub(hubId)!, select };
}
