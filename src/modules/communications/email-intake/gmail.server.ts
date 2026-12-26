// Home Trades email intake — read-only Gmail reader through the connector gateway.
// Server-only. Issues GET requests plus the one read-only batch POST; it never
// sends, labels, archives or deletes, and never logs message content.

import type { GmailMessageMeta, IntakeBlock } from "./policy";
import { isGmailId } from "./policy";

const GATEWAY = "https://connector-gateway.lovable.dev/google_mail/gmail/v1";
const BATCH = "https://connector-gateway.lovable.dev/google_mail/batch/gmail/v1";

export class GmailBlocked extends Error {
  constructor(readonly block: IntakeBlock, detail?: string) {
    super(detail ?? block);
  }
}

export interface GmailReader {
  profileEmail(): Promise<string | null>;
  userLabels(): Promise<{ id: string; name: string }[]>;
  listMessageIds(query: string, labelId: string | null, max: number): Promise<string[]>;
  metadata(ids: string[]): Promise<GmailMessageMeta[]>;
}

type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

function blockFor(status: number): IntakeBlock {
  if (status === 403) return "missing_permission";
  if (status === 401) return "identity_unproven";
  return "provider_error";
}

function metaFrom(raw: unknown): GmailMessageMeta | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (!isGmailId(r["id"]) || !isGmailId(r["threadId"])) return null;
  const labels = Array.isArray(r["labelIds"]) ? r["labelIds"].filter((l): l is string => typeof l === "string") : [];
  const payload = r["payload"] as { headers?: unknown } | undefined;
  const headers = Array.isArray(payload?.headers) ? (payload.headers as { name?: unknown; value?: unknown }[]) : [];
  const header = (n: string) => {
    const h = headers.find((x) => typeof x.name === "string" && x.name.toLowerCase() === n);
    return typeof h?.value === "string" ? h.value : null;
  };
  return {
    id: r["id"],
    threadId: r["threadId"],
    labelIds: labels,
    internalDate: typeof r["internalDate"] === "string" ? r["internalDate"] : null,
    from: header("from"),
    subject: header("subject"),
  };
}

/** Parses a multipart/mixed batch response. Any non-2xx part fails the whole read. */
export function parseBatch(contentType: string, body: string): unknown[] {
  const m = /^multipart\/mixed\b.*boundary=("?)([^";]+)\1/i.exec(contentType);
  if (!m?.[2]) throw new GmailBlocked("provider_error", "batch: not multipart");
  const out: unknown[] = [];
  for (const part of body.split(`--${m[2]}`)) {
    const text = part.replace(/^\r?\n/, "");
    if (!text.trim() || text.startsWith("--")) continue;
    const http = text.slice(text.search(/\r?\n\r?\n/)).replace(/^(\r?\n)+/, "");
    const status = /^HTTP\/\d(?:\.\d)?\s+(\d{3})/.exec(http);
    if (!status?.[1]) throw new GmailBlocked("provider_error", "batch: malformed part");
    const code = Number(status[1]);
    if (code < 200 || code > 299) throw new GmailBlocked(blockFor(code), `batch part ${code}`);
    const split = http.search(/\r?\n\r?\n/);
    try {
      out.push(JSON.parse(split < 0 ? "" : http.slice(split)));
    } catch {
      throw new GmailBlocked("provider_error", "batch: unreadable part");
    }
  }
  return out;
}

/** Builds the reader, or throws `not_connected` when the connection is absent. */
export function gmailReader(
  env: Record<string, string | undefined> = process.env,
  fetchImpl: Fetch = fetch,
): GmailReader {
  const lovable = env["LOVABLE_API_KEY"];
  const connection = env["GOOGLE_MAIL_API_KEY"];
  if (!lovable || !connection) throw new GmailBlocked("not_connected");
  const auth = { Authorization: `Bearer ${lovable}`, "X-Connection-Api-Key": connection };

  async function get(path: string): Promise<Record<string, unknown>> {
    let res: Response;
    try {
      res = await fetchImpl(`${GATEWAY}${path}`, { method: "GET", headers: auth });
    } catch {
      throw new GmailBlocked("provider_error", "network");
    }
    if (!res.ok) {
      console.error(`[email-intake] Gmail read refused [${res.status}]`); // status only, never content
      throw new GmailBlocked(blockFor(res.status), `status ${res.status}`);
    }
    const json: unknown = await res.json().catch(() => null);
    if (!json || typeof json !== "object") throw new GmailBlocked("provider_error", "not json");
    return json as Record<string, unknown>;
  }

  return {
    async profileEmail() {
      const p = await get("/users/me/profile?fields=emailAddress");
      return typeof p["emailAddress"] === "string" ? p["emailAddress"] : null;
    },
    async userLabels() {
      const r = await get("/users/me/labels?fields=labels(id,name,type)");
      const labels = Array.isArray(r["labels"]) ? (r["labels"] as Record<string, unknown>[]) : [];
      return labels
        .filter((l) => l["type"] === "user" && isGmailId(l["id"]) && typeof l["name"] === "string")
        .map((l) => ({ id: l["id"] as string, name: (l["name"] as string).slice(0, 80) }))
        .slice(0, 100);
    },
    async listMessageIds(query, labelId, max) {
      const p = new URLSearchParams({ q: query, maxResults: String(max), fields: "messages(id)" });
      if (labelId) p.append("labelIds", labelId);
      const r = await get(`/users/me/messages?${p.toString()}`);
      const list = Array.isArray(r["messages"]) ? (r["messages"] as { id?: unknown }[]) : [];
      return list.map((x) => x.id).filter(isGmailId).slice(0, max);
    },
    async metadata(ids) {
      const safe = ids.filter(isGmailId).slice(0, 50);
      if (!safe.length) return [];
      const boundary = `intake_${safe.length}_${safe[0]}`;
      const fields = "id,threadId,labelIds,internalDate,payload(headers)";
      const parts = safe.map(
        (id, i) =>
          `--${boundary}\r\nContent-Type: application/http\r\nContent-ID: <m${i}>\r\n\r\n` +
          `GET /gmail/v1/users/me/messages/${id}?format=metadata&metadataHeaders=From&metadataHeaders=Subject&fields=${encodeURIComponent(fields)}\r\n\r\n`,
      );
      let res: Response;
      try {
        res = await fetchImpl(BATCH, {
          method: "POST",
          headers: { ...auth, "Content-Type": `multipart/mixed; boundary=${boundary}` },
          body: `${parts.join("")}--${boundary}--\r\n`,
        });
      } catch {
        throw new GmailBlocked("provider_error", "network");
      }
      if (!res.ok) {
        console.error(`[email-intake] Gmail batch read refused [${res.status}]`);
        throw new GmailBlocked(blockFor(res.status), `status ${res.status}`);
      }
      const raw = parseBatch(res.headers.get("content-type") ?? "", await res.text());
      return raw.map(metaFrom).filter((x): x is GmailMessageMeta => x !== null);
    },
  };
}
