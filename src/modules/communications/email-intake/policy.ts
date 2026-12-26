// Home Trades email intake — pure policy. No I/O, safe in the browser.
//
// Owns: which mailbox may be read, which messages are eligible to be offered
// for review, and which fields of an approved enquiry become a lead.
// Knows: Gmail label names and RFC 5322 "From" shape. Stores nothing.

/** The only mailbox this intake may read. Code-fixed: no request can widen it. */
export const HOME_TRADES_MAILBOX = "hometradescompany@gmail.com";

export const EMAIL_LEAD_SOURCE = "email";
export const EMAIL_INTAKE_EVENT = "communication.email.received";
export const MAX_REVIEW = 25;
export const MAX_IMPORT = 25;

/** Gmail system labels that are never enquiries. */
export const EXCLUDED_LABELS = ["SENT", "TRASH", "SPAM", "DRAFT", "CHAT"] as const;

const GMAIL_ID = /^[A-Za-z0-9_-]{1,64}$/;
export const isGmailId = (v: unknown): v is string => typeof v === "string" && GMAIL_ID.test(v);

export function sameMailbox(a: unknown, b: string): boolean {
  return typeof a === "string" && a.trim().toLowerCase() === b.trim().toLowerCase() && a.trim() !== "";
}

/** Search text for the review list. Exclusions are always present. */
export function reviewQuery(labelId: string | null): string {
  const base = "-in:sent -in:trash -in:spam -in:drafts -in:chats";
  return labelId ? base : `in:inbox ${base}`;
}

/** A message is offered only when it sits in the reviewed place and in no excluded one. */
export function isEligible(labelIds: unknown, requiredLabel: string | null): boolean {
  if (!Array.isArray(labelIds) || !labelIds.every((l) => typeof l === "string")) return false;
  const set = new Set(labelIds as string[]);
  if (EXCLUDED_LABELS.some((l) => set.has(l))) return false;
  return set.has(requiredLabel ?? "INBOX");
}

const clean = (s: string, max: number) =>
  s.replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max);

export function parseFrom(header: string): { name: string; email: string } | null {
  const h = clean(header, 400);
  const angle = h.match(/^(.*)<([^<>\s]+@[^<>\s]+)>\s*$/);
  const email = (angle ? angle[2] : h)?.trim().toLowerCase() ?? "";
  if (!/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(email)) return null;
  const name = angle ? clean((angle[1] ?? "").replace(/^"|"$/g, "").replace(/"/g, ""), 120) : "";
  return { name, email };
}

export interface GmailMessageMeta {
  id: string;
  threadId: string;
  labelIds: string[];
  internalDate: string | null;
  from: string | null;
  subject: string | null;
}

export interface EnquiryCandidate {
  messageId: string;
  fromName: string;
  fromEmail: string;
  subject: string;
  receivedAt: string | null;
  alreadyImported: boolean;
}

/** Turns provider metadata into a review row, or null when it must not be offered. */
export function toCandidate(
  m: GmailMessageMeta,
  mailbox: string,
  requiredLabel: string | null,
): Omit<EnquiryCandidate, "alreadyImported"> | null {
  if (!isGmailId(m.id) || !isGmailId(m.threadId)) return null;
  if (!isEligible(m.labelIds, requiredLabel)) return null;
  const from = m.from ? parseFrom(m.from) : null;
  if (!from || sameMailbox(from.email, mailbox)) return null; // our own mail is never an enquiry
  const ms = m.internalDate && /^\d{1,16}$/.test(m.internalDate) ? Number(m.internalDate) : NaN;
  return {
    messageId: m.id,
    fromName: from.name,
    fromEmail: from.email,
    subject: clean(m.subject ?? "", 160) || "(no subject)",
    receivedAt: Number.isFinite(ms) ? new Date(ms).toISOString() : null,
  };
}

/** The only fields of an approved enquiry that are stored. No body, no attachments. */
export function leadFields(c: Omit<EnquiryCandidate, "alreadyImported">) {
  const who = c.fromName ? `${c.fromName} <${c.fromEmail}>` : c.fromEmail;
  const when = c.receivedAt ? ` · received ${c.receivedAt.slice(0, 10)}` : "";
  return {
    title: c.subject,
    source: EMAIL_LEAD_SOURCE,
    notes: `Email enquiry from ${who}${when}`,
  };
}

/** Opaque one-way receipt of mailbox + thread. Stable across re-imports and replies. */
export async function sourceReceipt(mailbox: string, threadId: string): Promise<string> {
  const bytes = new TextEncoder().encode(`gmail-thread\n${mailbox.trim().toLowerCase()}\n${threadId}`);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  const hex = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
  return `gmail-thread:v1:${hex}`;
}

export type IntakeBlock =
  | "forbidden"
  | "no_organisation"
  | "not_connected"
  | "identity_unproven"
  | "wrong_mailbox"
  | "missing_permission"
  | "provider_error";

export const BLOCK_MESSAGES: Record<IntakeBlock, { title: string; steps: string[] }> = {
  forbidden: { title: "Staff access is required for email intake.", steps: [] },
  no_organisation: {
    title: "Your account has no active organisation, so there is nowhere to put a lead.",
    steps: ["Choose an active organisation, then try again."],
  },
  not_connected: {
    title: "Gmail is not connected to this project.",
    steps: [
      "In Lovable, open Connectors and choose Gmail.",
      `Sign in as ${HOME_TRADES_MAILBOX} and allow read-only access.`,
      "Link that connection to this project, then press Check mailbox again.",
    ],
  },
  identity_unproven: {
    title: "The connected mailbox could not prove which account it is, so nothing was read.",
    steps: [
      "In Lovable, open Connectors, choose Gmail and reconnect.",
      `Sign in as ${HOME_TRADES_MAILBOX}, then press Check mailbox again.`,
    ],
  },
  wrong_mailbox: {
    title: `The connected Gmail account is not ${HOME_TRADES_MAILBOX}, so nothing was read.`,
    steps: [
      "In Lovable, open Connectors and choose Gmail.",
      `Reconnect while signed in as ${HOME_TRADES_MAILBOX}.`,
      "Press Check mailbox again.",
    ],
  },
  missing_permission: {
    title: "The Gmail connection does not allow reading messages.",
    steps: ["In Lovable, open Connectors, choose Gmail and reconnect with read-only access ticked."],
  },
  provider_error: {
    title: "Gmail did not answer as expected, so nothing was read or imported.",
    steps: ["Try again in a minute. If it keeps failing, reconnect Gmail in Connectors."],
  },
};
