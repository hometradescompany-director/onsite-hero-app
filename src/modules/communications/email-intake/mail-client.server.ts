// Server-only mailbox detail and explicit reply operations. No body persistence.
import { createHmac, createHash, timingSafeEqual } from "node:crypto";
import {
  HOME_TRADES_MAILBOX,
  isGmailId,
  isEligible,
  parseFrom,
  sameMailbox,
  messageReceipt,
} from "./policy";
import { GmailBlocked } from "./gmail.server";
import { authorize, verifiedReader, type IntakeDeps } from "./intake.server";

const BASE = "https://connector-gateway.lovable.dev/google_mail/gmail/v1/users/me";
const MAX_TEXT = 100_000;
const MAX_REPLY = 20_000;
type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : {};
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
const decode = (s: string) => Buffer.from(s, "base64url").toString("utf8");
const b64 = (s: string) => Buffer.from(s, "utf8").toString("base64url");
// Replace each control character with a space before trimming, including CR/LF.
const cleanHeader = (value: string) =>
  Array.from(value, (character) => {
    const code = character.charCodeAt(0);
    return code <= 31 || code === 127 ? " " : character;
  })
    .join("")
    .trim();
const safeAddress = (s: string) =>
  /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(s);
const validMessageId = (s: string) => /^<[^<>\s\r\n]+@[^<>\s\r\n]+>$/.test(s) && s.length <= 500;
function header(payload: Obj, name: string) {
  const list = Array.isArray(payload.headers) ? payload.headers : [];
  const value = list
    .map(obj)
    .find((h) => typeof h.name === "string" && h.name.toLowerCase() === name)?.value;
  return typeof value === "string" ? cleanHeader(value) : "";
}

export function parseMessage(raw: unknown, wanted: string, label: string | null) {
  const m = obj(raw),
    p = obj(m.payload);
  if (m.id !== wanted || !isGmailId(m.threadId) || !isEligible(m.labelIds, label))
    throw new Error("Message unavailable.");
  const from = parseFrom(header(p, "from"));
  if (!from || sameMailbox(from.email, HOME_TRADES_MAILBOX))
    throw new Error("Message unavailable.");
  const subject = header(p, "subject").slice(0, 998);
  const messageIdHeader = header(p, "message-id");
  const replyTo = parseFrom(header(p, "reply-to"));
  // Never silently redirect replies; where a distinct Reply-To exists, refuse reply.
  const replyAllowed =
    safeAddress(from.email) &&
    validMessageId(messageIdHeader) &&
    (!header(p, "reply-to") || replyTo?.email === from.email);
  const texts: string[] = [];
  const attachments: { name: string; mime: string; size: number | null }[] = [];
  let htmlOnly = false,
    truncated = false,
    count = 0;
  let htmlText = "";
  function walk(part: Obj, depth: number) {
    if (++count > 300 || depth > 12) {
      truncated = true;
      return;
    }
    const mime = typeof part.mimeType === "string" ? part.mimeType.toLowerCase() : "";
    const name = typeof part.filename === "string" ? part.filename.slice(0, 200) : "";
    const body = obj(part.body);
    const disposition = header(part, "content-disposition").toLowerCase();
    if (name || disposition.startsWith("attachment") || typeof body.attachmentId === "string") {
      attachments.push({
        name: name || "(unnamed)",
        mime,
        size: typeof body.size === "number" ? body.size : null,
      });
      return;
    }
    if (mime === "text/plain" && typeof body.data === "string") {
      const limit = Math.max(0, MAX_TEXT - texts.join("\n").length);
      if (body.data.length > Math.ceil((limit * 4) / 3) + 8) truncated = true;
      const text = decode(body.data.slice(0, Math.ceil((limit * 4) / 3) + 8));
      if (text.length > limit) truncated = true;
      if (limit) texts.push(text.slice(0, limit));
    } else if (mime === "text/html") {
      htmlOnly = true;
      if (!htmlText && typeof body.data === "string") {
        const limit = MAX_TEXT * 4;
        if (body.data.length > limit) truncated = true;
        htmlText = decode(body.data.slice(0, limit))
          .replace(/<!--[\s\S]*?-->/g, "")
          .replace(/<(script|style|head)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, "")
          .replace(/<\/?(?:p|div|br|li|tr|h[1-6])\b[^>]*>/gi, "\n")
          .replace(/<[^>]*>/g, "")
          .replace(
            /&(?:nbsp|amp|lt|gt|quot|#39);/gi,
            (x) =>
              (
                ({
                  "&nbsp;": " ",
                  "&amp;": "&",
                  "&lt;": "<",
                  "&gt;": ">",
                  "&quot;": '"',
                  "&#39;": "'",
                }) as Record<string, string>
              )[x.toLowerCase()] ?? x,
          )
          .trim();
        if (htmlText.length > MAX_TEXT) truncated = true;
      }
    } else if (mime.startsWith("multipart/") && Array.isArray(part.parts))
      for (const child of part.parts) walk(obj(child), depth + 1);
  }
  walk(p, 0);
  return {
    id: wanted,
    threadId: m.threadId,
    from: from.email,
    subject,
    messageIdHeader,
    body: (texts.length ? texts.join("\n") : htmlText).slice(0, MAX_TEXT),
    htmlOnly: htmlOnly && !texts.length,
    truncated,
    attachments,
    replyAllowed,
  };
}
export type OpenMessage = ReturnType<typeof parseMessage>;

export function replyMime(m: OpenMessage, body: string): string {
  if (!m.replyAllowed || !body.trim() || body.length > MAX_REPLY)
    throw new Error("Reply unavailable.");
  const subject = /^re:/i.test(m.subject) ? m.subject : "Re: " + m.subject;
  if (Buffer.byteLength(subject) > 500) throw new Error("Subject too long for safe reply.");
  const chunks: string[] = [];
  let chunk = "";
  for (const char of subject) {
    if (Buffer.byteLength(chunk + char) > 36) {
      chunks.push(chunk);
      chunk = "";
    }
    chunk += char;
  }
  if (chunk) chunks.push(chunk);
  const encoded = chunks
    .map((s) => "=?UTF-8?B?" + Buffer.from(s, "utf8").toString("base64") + "?=")
    .join("\r\n ");
  return b64(
    [
      "From: " + HOME_TRADES_MAILBOX,
      "To: " + m.from,
      "Subject: " + encoded,
      "In-Reply-To: " + m.messageIdHeader,
      "References: " + m.messageIdHeader,
      "MIME-Version: 1.0",
      "Content-Type: text/plain; charset=UTF-8",
      "Content-Transfer-Encoding: base64",
      "",
      Buffer.from(body, "utf8")
        .toString("base64")
        .match(/.{1,76}/g)
        ?.join("\r\n") ?? "",
    ].join("\r\n"),
  );
}
type Fetch = (url: string, init?: RequestInit) => Promise<Response>;
export function mailboxTransport(
  env: Record<string, string | undefined> = process.env,
  fetcher: Fetch = fetch,
) {
  const { LOVABLE_API_KEY, GOOGLE_MAIL_API_KEY } = env;
  if (!LOVABLE_API_KEY || !GOOGLE_MAIL_API_KEY) throw new GmailBlocked("not_connected");
  const headers = {
    Authorization: "Bearer " + LOVABLE_API_KEY,
    "X-Connection-Api-Key": GOOGLE_MAIL_API_KEY,
  };
  async function request(path: string, data?: unknown) {
    // Never retry side effects. A dropped POST response is an unknown outcome.
    const res = await fetcher(BASE + path, {
      method: data === undefined ? "GET" : "POST",
      redirect: "error",
      headers: {
        ...headers,
        ...(data === undefined ? {} : { "Content-Type": "application/json" }),
      },
      ...(data === undefined ? {} : { body: JSON.stringify(data) }),
    });
    if (!res.ok)
      throw new GmailBlocked(
        res.status === 403
          ? "missing_permission"
          : res.status === 401
            ? "identity_unproven"
            : "provider_error",
      );
    return obj(await res.json());
  }
  const get = (id: string, label: string | null) => {
    if (!isGmailId(id)) throw new Error("Invalid message.");
    return request("/messages/" + id + "?format=full").then((r) => parseMessage(r, id, label));
  };
  return {
    get,
    createDraft: (threadId: string, raw: string) =>
      request("/drafts", { message: { threadId, raw } }),
    getDraft: (id: string) => request("/drafts/" + id + "?format=raw"),
    sendDraft: (id: string) => request("/drafts/send", { id }),
  };
}
type Transport = ReturnType<typeof mailboxTransport>;
type Claim = {
  user: string;
  org: string;
  draft: string;
  message: string;
  thread: string;
  rawHash: string;
  expiry: number;
};
const sign = (s: string, k: string) =>
  createHmac("sha256", k)
    .update("atlas-email-reply-v1:" + s)
    .digest("base64url");
function encodeClaim(c: Claim, key: string) {
  const data = b64(JSON.stringify(c));
  return data + "." + sign(data, key);
}
function verifyClaim(token: string, key: string): Claim {
  const parts = token.split(".");
  if (parts.length !== 2 || token.length > 4096) throw new Error("Invalid confirmation.");
  const expected = Buffer.from(sign(parts[0]!, key)),
    got = Buffer.from(parts[1]!);
  if (got.length !== expected.length || !timingSafeEqual(expected, got))
    throw new Error("Invalid confirmation.");
  const c = JSON.parse(decode(parts[0]!)) as Claim;
  if (!isGmailId(c.draft) || !isGmailId(c.thread) || !isGmailId(c.message) || c.expiry < Date.now())
    throw new Error("Expired confirmation.");
  return c;
}
function rawDigest(r: Obj, id: string, thread: string) {
  const m = obj(r.message);
  if (r.id !== id || m.threadId !== thread || typeof m.raw !== "string")
    throw new Error("Draft cannot be verified.");
  return hash(Buffer.from(m.raw, "base64url").toString("base64"));
}
type ClientDeps = IntakeDeps & {
  transport: () => Transport;
  enabled?: boolean;
  key?: string;
  claim?: (receipt: string) => Promise<boolean>;
  recordSent?: (receipt: string) => Promise<boolean>;
};
async function access(d: ClientDeps, writing: boolean) {
  const a = await authorize(d);
  if ("ok" in a) throw new Error("Mailbox access refused.");
  if (writing) {
    if (!d.enabled || !d.key || d.key.length < 32)
      throw new Error("Reply sending is not commissioned.");
    const checks = await Promise.all(
      ["owner", "admin"].map((role) => d.db.rpc("has_role", { _user_id: d.userId, _role: role })),
    );
    if (checks.some((r) => r.error) || !checks.some((r) => r.data === true))
      throw new Error("Reply authority refused.");
  }
  await verifiedReader(d);
  return { org: a.orgId, user: d.userId as string };
}
export async function openMail(d: ClientDeps, id: string, label: string | null) {
  await access(d, false);
  const m = await d.transport().get(id, label);
  return {
    ...m,
    messageIdHeader: undefined,
    threadId: undefined,
    replyAllowed: m.replyAllowed && !!d.enabled && !!d.key && d.key.length >= 32,
  };
}
export async function prepareReply(d: ClientDeps, id: string, label: string | null, body: string) {
  const a = await access(d, true);
  const t = d.transport(),
    m = await t.get(id, label);
  const raw = replyMime(m, body);
  const r = await t.createDraft(m.threadId, raw);
  if (!isGmailId(r.id)) throw new Error("Draft creation outcome unknown; inspect Gmail drafts.");
  const rawHash = rawDigest(await t.getDraft(r.id), r.id, m.threadId);
  if (rawHash !== hash(Buffer.from(raw, "base64url").toString("base64")))
    throw new Error("Provider changed the reply draft; inspect Gmail drafts.");
  const token = encodeClaim(
    {
      ...a,
      draft: r.id,
      message: id,
      thread: m.threadId,
      rawHash,
      expiry: Date.now() + 5 * 60_000,
    },
    d.key!,
  );
  return { token, recipient: m.from, subject: m.subject, body };
}
export async function sendReply(d: ClientDeps, token: string) {
  const a = await access(d, true);
  const c = verifyClaim(token, d.key!);
  if (c.user !== a.user || c.org !== a.org)
    throw new Error("Confirmation belongs to another operator.");
  const t = d.transport();
  if (rawDigest(await t.getDraft(c.draft), c.draft, c.thread) !== c.rawHash)
    throw new Error("Draft changed; inspect Gmail drafts.");
  const receipt = await messageReceipt(HOME_TRADES_MAILBOX, c.draft);
  if (!d.claim || !(await d.claim(receipt)))
    throw new Error(
      "Send already claimed or audit unavailable; inspect Gmail drafts or sent mail.",
    );
  let r: Obj;
  try {
    r = await t.sendDraft(c.draft);
  } catch {
    return { status: "unknown" as const, receiptPersisted: false };
  }
  if (!isGmailId(r.id) || r.threadId !== c.thread)
    return { status: "unknown" as const, receiptPersisted: false };
  const sentReceipt = await messageReceipt(HOME_TRADES_MAILBOX, r.id);
  return {
    status: "sent" as const,
    receiptPersisted: !!(await d.recordSent?.(sentReceipt).catch(() => false)),
  };
}
