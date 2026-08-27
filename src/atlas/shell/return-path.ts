// Atlas-level return path.
//
// The breadcrumb used to be derived from the URL alone, so descending into a
// building lost the context it was entered from (which hub/building card, and
// which Atlas Home view). This module persists that context in navigation
// state so `Atlas > Software > Witness` always restores the same place.
//
// It stores navigation context only: an object id, its label, its route and
// the Atlas Home view it was entered from. It carries no authority, no data
// and no truth claim — if the stored context does not match the current path,
// it is ignored rather than trusted.
import { useEffect, useState } from "react";

const KEY = "atlas.return-path.v1";

export interface AtlasReturnPath {
  /** Atlas Home object id, e.g. "building.software". */
  objectId: string;
  /** Label as rendered on Atlas Home. */
  label: string;
  /** Route the context was entered at, e.g. "/more/software". */
  to: string;
  /** Atlas Home view the descent started from. */
  view: "spatial" | "operational";
}

type Listener = (value: AtlasReturnPath | null) => void;
const listeners = new Set<Listener>();
let cached: AtlasReturnPath | null | undefined;

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    return null;
  }
}

export function readAtlasReturnPath(): AtlasReturnPath | null {
  if (cached !== undefined) return cached;
  const raw = storage()?.getItem(KEY);
  if (!raw) return (cached = null);
  try {
    const parsed = JSON.parse(raw) as AtlasReturnPath;
    cached = parsed && parsed.to && parsed.label ? parsed : null;
  } catch {
    cached = null;
  }
  return cached;
}

export function rememberAtlasReturnPath(value: AtlasReturnPath) {
  cached = value;
  try {
    storage()?.setItem(KEY, JSON.stringify(value));
  } catch {
    /* storage unavailable — context degrades to URL-only, never fails */
  }
  for (const l of listeners) l(value);
}

export function clearAtlasReturnPath() {
  cached = null;
  try {
    storage()?.removeItem(KEY);
  } catch {
    /* ignore */
  }
  for (const l of listeners) l(null);
}

/**
 * The stored context, but only when it actually contains the current path.
 * A stale context from a different branch of Atlas is never applied.
 */
export function resolveAtlasReturnPath(
  pathname: string,
  stored = readAtlasReturnPath(),
): AtlasReturnPath | null {
  if (!stored) return null;
  const base = stored.to.replace(/\/+$/, "");
  if (!base || base === "/") return null;
  return pathname === base || pathname.startsWith(`${base}/`) ? stored : null;
}

export function useAtlasReturnPath(pathname: string): AtlasReturnPath | null {
  const [stored, setStored] = useState<AtlasReturnPath | null>(() => readAtlasReturnPath());
  useEffect(() => {
    const listener: Listener = (v) => setStored(v);
    listeners.add(listener);
    setStored(readAtlasReturnPath());
    return () => {
      listeners.delete(listener);
    };
  }, []);
  return resolveAtlasReturnPath(pathname, stored);
}
