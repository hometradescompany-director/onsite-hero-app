// Home Trades email intake — read-only Gmail reader through the connector gateway.
// Server-only. Issues GET requests plus the one read-only batch POST; it never
// sends, labels, archives or deletes, and never logs message content.

import type { GmailMessageMeta, IntakeBlock } from "./policy";
import { isGmailId, isPageToken } from "./policy";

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
  /** One page of ids, newest first, with the token for the next older page. */
  listPage(query: string, labelId: string | null, max: number, pageToken: string | null): Promise<{ ids: string[]; next: string | null }>;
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

interface BatchPart { code: number; json: unknown }

function batchParts(contentType: string, body: string): BatchPart[] {
  const m = /^multipart\/mixed\b.*boundary=("?)([^";]+)\1/i.exec(contentType);
  if (!m?.[2]) throw new GmailBlocked("provider_error", "batch: not multipart");
  const out: BatchPart[] = [];
  for (const part of body.split(`--${m[2]}`)) {
    const text = part.replace(/^\r?\n/, "");
    if (!text.trim() || text.startsWith("--")) continue;
    const http = text.slice(text.search(/\r?\n\r?\n/)).replace(/^(\r?\n)+/, "");
    const status = /^HTTP\/\d(?:\.\d)?\s+(\d{3})/.exec(http);
    if (!status?.[1]) throw new GmailBlocked("provider_error", "batch: malformed part");
    const split = http.search(/\r?\n\r?\n/);
    let json: unknown;
    try {
      json = JSON.parse(split < 0 ? "" : http.slice(split));
    } catch {
      json = undefined;
    }
    out.push({ code: Number(status[1]), json });
  }
  return out;
}

/** Strict parse of a multipart/mixed batch response: any non-2xx part fails the whole read. */
export function parseBatch(contentType: string, body: string): unknown[] {
  return batchParts(contentType, body).map((p) => {
    if (p.code < 200 || p.code > 299) throw new GmailBlocked(blockFor(p.code), `batch part ${p.code}`);
    if (p.json === undefined) throw new GmailBlocked("provider_error", "batch: unreadable part");
    return p.json;
  });
}

/**
 * Per-message parse: one busy, missing or unreadable message is left out and
 * the rest are kept. A sign-in or permission refusal still stops the read.
 */
export function parseBatchTolerant(contentType: string, body: string): unknown[] {
  const out: unknown[] = [];
  for (const p of batchParts(contentType, body)) {
    if (p.code === 401 || p.code === 403) throw new GmailBlocked(blockFor(p.code), `batch part ${p.code}`);
    if (p.code >= 200 && p.code <= 299 && p.json !== undefined) out.push(p.json);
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
    let res: Response | null = null;
    // One retry for a dropped connection, a busy mailbox or a provider fault.
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        res = await fetchImpl(`${GATEWAY}${path}`, { method: "GET", headers: auth });
      } catch {
        res = null;
        continue;
      }
      if (res.status !== 429 && res.status < 500) break;
    }
    if (!res) throw new GmailBlocked("provider_error", "network");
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
    async listPage(query, labelId, max, pageToken) {
      const p = new URLSearchParams({ q: query, maxResults: String(max), fields: "messages(id),nextPageToken" });
      if (labelId) p.append("labelIds", labelId);
      if (isPageToken(pageToken)) p.set("pageToken", pageToken);
      const r = await get(`/users/me/messages?${p.toString()}`);
      const list = Array.isArray(r["messages"]) ? (r["messages"] as { id?: unknown }[]) : [];
      const next = r["nextPageToken"];
      return { ids: list.map((x) => x.id).filter(isGmailId).slice(0, max), next: isPageToken(next) ? next : null };
    },
    async listMessageIds(query, labelId, max) {
      return (await this.listPage(query, labelId, max, null)).ids;
    },
    async metadata(ids) {
      const safe = [...new Set(ids.filter(isGmailId))].slice(0, 50);
      const got: GmailMessageMeta[] = [];
      let last: GmailBlocked | null = null;
      // Second pass asks again only for the messages the first pass did not return.
      for (let attempt = 0; attempt < 2; attempt += 1) {
        const missing = safe.filter((id) => !got.some((m) => m.id === id));
        if (!missing.length) break;
        try {
          // Keep only answers to what was asked, once each.
          for (const m of await batch(missing)) {
            if (missing.includes(m.id) && !got.some((g) => g.id === m.id)) got.push(m);
          }
          last = null;
        } catch (e) {
          if (!(e instanceof GmailBlocked) || e.block !== "provider_error") throw e;
          last = e;
        }
      }
      if (!got.length && last) throw last;
      return got;
    },
  };

  async function batch(safe: string[]): Promise<GmailMessageMeta[]> {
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
      const raw = parseBatchTolerant(res.headers.get("content-type") ?? "", await res.text());
      return raw.map(metaFrom).filter((x): x is GmailMessageMeta => x !== null);
  }
}
