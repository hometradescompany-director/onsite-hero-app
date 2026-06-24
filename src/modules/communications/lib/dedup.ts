// Deterministic dedup hash for communications.
// Same channel + direction + handle (normalized) + minute-rounded timestamp + body
// always collapses to a single row across re-imports.

import type { ParsedMessage } from "../types";
import { normalizeHandle } from "./parsers";

export function dedupHash(m: ParsedMessage, source: string): string {
  if (m.external_id) return `${source}:${m.external_id}`;
  const ts = new Date(m.occurred_at);
  const minute = Math.floor(ts.getTime() / 60000); // collapse near-duplicates
  const key = [
    m.channel, m.direction,
    normalizeHandle(m.contact_handle ?? "").slice(-9),
    minute,
    (m.body ?? "").trim().slice(0, 200),
  ].join("|");
  // djb2-ish, deterministic; we don't need crypto here.
  let h = 5381;
  for (let i = 0; i < key.length; i++) h = ((h << 5) + h + key.charCodeAt(i)) | 0;
  return `h:${(h >>> 0).toString(36)}:${minute}`;
}
