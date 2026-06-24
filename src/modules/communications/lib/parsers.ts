// Parsers for SMS export files. Pure functions — no IO, no DB.
//
// Supported sources today:
//   - SMS Backup & Restore (Android) — XML <sms ...> / <mms ...> nodes
//   - iMazing (iOS) — CSV with columns: Date, Type, Sender, Recipient, Body, Service, Attachment
//   - Generic JSON array of { direction, body, ts, from?, to?, attachments? }
//
// All parsers return ParsedMessage[] in arbitrary order. The importer
// is responsible for filtering to the chosen customer, deduping, and
// stamping property/customer ids.

import type { ParsedMessage } from "../types";

function isoFromMillis(ms: number | string): string {
  const n = typeof ms === "string" ? Number(ms) : ms;
  return new Date(n).toISOString();
}

/** SMS Backup & Restore XML. Attribute order isn't guaranteed, so we
 *  parse with simple regex on each <sms .../> or <mms ...>...</mms> node. */
export function parseSmsBackupRestoreXml(xml: string): ParsedMessage[] {
  const out: ParsedMessage[] = [];
  const re = /<sms\b([^/>]*)\/>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(xml))) {
    const attrs = parseAttrs(m[1]);
    if (!attrs.date || !attrs.address) continue;
    // type: 1 = received, 2 = sent
    const direction = attrs.type === "2" ? "outbound" : "inbound";
    out.push({
      channel: "sms",
      direction,
      contact_handle: attrs.address ?? null,
      body: decodeXmlEntities(attrs.body ?? ""),
      occurred_at: isoFromMillis(attrs.date),
      external_id: null,
      raw: attrs,
    });
  }
  // MMS — minimal support: capture body if any text part exists.
  const mmsRe = /<mms\b([^>]*)>([\s\S]*?)<\/mms>/g;
  while ((m = mmsRe.exec(xml))) {
    const attrs = parseAttrs(m[1]);
    if (!attrs.date) continue;
    const inner = m[2];
    const partRe = /<part\b([^/>]*)\/>/g;
    let p: RegExpExecArray | null;
    let text = "";
    const attachments: ParsedMessage["attachments"] = [];
    while ((p = partRe.exec(inner))) {
      const pa = parseAttrs(p[1]);
      if (pa.ct?.startsWith("text/")) text += decodeXmlEntities(pa.text ?? "");
      else if (pa.ct) attachments.push({ mime: pa.ct, name: pa.cl ?? pa.name });
    }
    const direction = attrs.msg_box === "2" ? "outbound" : "inbound";
    out.push({
      channel: "mms",
      direction,
      contact_handle: attrs.address ?? null,
      body: text,
      occurred_at: isoFromMillis(attrs.date),
      external_id: null,
      attachments,
      raw: attrs,
    });
  }
  return out;
}

/** iMazing-style CSV. We allow flexible column names. */
export function parseImazingCsv(csv: string, ownPhone?: string): ParsedMessage[] {
  const rows = parseCsv(csv);
  if (rows.length === 0) return [];
  const header = rows[0].map((h) => h.toLowerCase().trim());
  const idx = (name: string) => header.findIndex((h) => h === name || h.includes(name));
  const iDate = idx("date") >= 0 ? idx("date") : idx("time");
  const iType = idx("type");
  const iFrom = idx("sender") >= 0 ? idx("sender") : idx("from");
  const iTo   = idx("recipient") >= 0 ? idx("recipient") : idx("to");
  const iBody = idx("body") >= 0 ? idx("body") : idx("text") >= 0 ? idx("text") : idx("message");
  const iAtt  = idx("attachment");
  const out: ParsedMessage[] = [];
  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];
    if (!row || row.length === 0) continue;
    const dateStr = row[iDate];
    if (!dateStr) continue;
    const ts = new Date(dateStr);
    if (isNaN(ts.getTime())) continue;
    const type = (iType >= 0 ? row[iType] : "").toLowerCase();
    const from = iFrom >= 0 ? row[iFrom] : "";
    const to   = iTo   >= 0 ? row[iTo]   : "";
    const body = iBody >= 0 ? row[iBody] : "";
    const direction: ParsedMessage["direction"] =
      type.includes("sent") || type === "outgoing" || type === "out"
        ? "outbound"
        : type.includes("recei") || type === "incoming" || type === "in"
          ? "inbound"
          : ownPhone && normalizeHandle(from) === normalizeHandle(ownPhone)
            ? "outbound" : "inbound";
    const handle = direction === "outbound" ? to : from;
    const att = iAtt >= 0 ? row[iAtt] : "";
    out.push({
      channel: "sms",
      direction,
      contact_handle: handle || null,
      body: body ?? "",
      occurred_at: ts.toISOString(),
      attachments: att ? [{ name: att }] : [],
      raw: { row },
    });
  }
  return out;
}

/** Generic JSON: array of { direction, body, ts/date/occurred_at, from?, to?, attachments? } */
export function parseGenericJson(text: string): ParsedMessage[] {
  let parsed: any;
  try { parsed = JSON.parse(text); } catch { return []; }
  const arr = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.messages) ? parsed.messages : [];
  return arr.map((m: any): ParsedMessage | null => {
    const ts = m.occurred_at ?? m.ts ?? m.date ?? m.timestamp;
    if (!ts) return null;
    const direction = (m.direction === "outbound" || m.direction === "sent") ? "outbound" : "inbound";
    return {
      channel: (m.channel ?? "sms") as ParsedMessage["channel"],
      direction,
      contact_handle: m.from ?? m.to ?? m.handle ?? null,
      body: String(m.body ?? m.text ?? ""),
      occurred_at: new Date(ts).toISOString(),
      external_id: m.id ?? null,
      attachments: m.attachments ?? [],
      raw: m,
    };
  }).filter(Boolean) as ParsedMessage[];
}

export function autoParse(filename: string, text: string, ownPhone?: string): ParsedMessage[] {
  const lower = filename.toLowerCase();
  if (lower.endsWith(".xml") || text.trimStart().startsWith("<?xml") || text.includes("<sms"))
    return parseSmsBackupRestoreXml(text);
  if (lower.endsWith(".json") || text.trimStart().startsWith("[") || text.trimStart().startsWith("{"))
    return parseGenericJson(text);
  return parseImazingCsv(text, ownPhone);
}

// ---- tiny helpers -----------------------------------------------

function parseAttrs(src: string): Record<string, string> {
  const out: Record<string, string> = {};
  const re = /(\w[\w:_-]*)\s*=\s*"([^"]*)"/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src))) out[m[1]] = m[2];
  return out;
}

function decodeXmlEntities(s: string): string {
  return s.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)));
}

/** Minimal RFC4180-ish CSV parser (handles quoted fields with commas/newlines). */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') q = false;
      else cell += c;
    } else {
      if (c === '"') q = true;
      else if (c === ",") { row.push(cell); cell = ""; }
      else if (c === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
      else if (c === "\r") { /* skip */ }
      else cell += c;
    }
  }
  if (cell.length > 0 || row.length > 0) { row.push(cell); rows.push(row); }
  return rows;
}

export function normalizeHandle(h: string | null | undefined): string {
  if (!h) return "";
  return h.replace(/[^0-9a-zA-Z@.]+/g, "").toLowerCase();
}

/** Match handles by last 9 digits (phone) or full email. */
export function handlesMatch(a: string | null, b: string | null): boolean {
  if (!a || !b) return false;
  const na = normalizeHandle(a), nb = normalizeHandle(b);
  if (!na || !nb) return false;
  if (na.includes("@") || nb.includes("@")) return na === nb;
  const ta = na.slice(-9), tb = nb.slice(-9);
  return ta.length >= 6 && ta === tb;
}
