// Home Trades email intake — server orchestration.
//
// Order is fixed: caller authority -> mailbox identity -> read -> (import).
// Nothing is read before the connected account proves it is the Home Trades
// mailbox, and nothing becomes a lead unless the operator selected it and the
// server re-read it from the mailbox. Leads are written with the caller's own
// access, so row-level rules and the active organisation still apply.

import {
  BLOCK_MESSAGES,
  EMAIL_INTAKE_EVENT,
  HOME_TRADES_MAILBOX,
  MAX_IMPORT,
  MAX_REVIEW,
  isGmailId,
  isLeadClassification,
  isCommercialClassification,
  type LeadClassification,
  isPageToken,
  leadFields,
  messageReceipt,
  reviewQuery,
  sameMailbox,
  sourceReceipt,
  toCandidate,
  type EngineeringSignal,
  type EnquiryCandidate,
  type IntakeBlock,
} from "./policy";
import { GmailBlocked, type GmailReader } from "./gmail.server";

type Result = { data: unknown; error: { code?: string; message?: string } | null };

/** The slice of the caller's database client this module uses. */
export interface IntakeDb {
  rpc(name: string, args: Record<string, unknown>): PromiseLike<Result>;
  from(table: "leads"): {
    select(cols: string): { in(col: string, values: string[]): PromiseLike<Result> };
    insert(row: Record<string, unknown>): { select(cols: string): { single(): PromiseLike<Result> } };
  };
}

export interface IntakeDeps {
  db: IntakeDb;
  userId: unknown;
  gmail: () => GmailReader;
  emit?: (e: { leadId: string; receipt: string; occurredAt: string | null; classification?: LeadClassification }) => Promise<void>;
  /** Which of these engineering receipts are already on the event spine. */
  recorded?: (receipts: string[]) => Promise<string[]>;
  /** Appends one engineering report to the event spine; throws when it could not be saved. */
  record?: (e: { receipt: string; signal: EngineeringSignal; occurredAt: string | null }) => Promise<"created" | "duplicate">;
}

export type Blocked = { ok: false; block: IntakeBlock; title: string; steps: string[] };
const blocked = (block: IntakeBlock): Blocked => ({ ok: false, block, ...BLOCK_MESSAGES[block] });

/** Staff (owners included) with an active organisation; any error or odd result refuses. */
export async function authorize(d: IntakeDeps): Promise<{ orgId: string } | Blocked> {
  if (typeof d.userId !== "string" || !d.userId) return blocked("forbidden");
  try {
    const staff = await d.db.rpc("is_staff", { _user_id: d.userId });
    if (staff.error || staff.data !== true) return blocked("forbidden");
    const org = await d.db.rpc("active_organisation_id", { _user_id: d.userId });
    if (org.error) return blocked("forbidden");
    if (typeof org.data !== "string" || !org.data) return blocked("no_organisation");
    return { orgId: org.data };
  } catch {
    return blocked("forbidden");
  }
}

/** Proves the connected account is the Home Trades mailbox before any message read. */
export async function verifiedReader(d: IntakeDeps): Promise<GmailReader> {
  const reader = d.gmail();
  const email = await reader.profileEmail();
  if (!email) throw new GmailBlocked("identity_unproven");
  if (!sameMailbox(email, HOME_TRADES_MAILBOX)) throw new GmailBlocked("wrong_mailbox");
  return reader;
}

function asBlocked(e: unknown): Blocked {
  if (e instanceof GmailBlocked) return blocked(e.block);
  console.error("[email-intake] unexpected failure");
  return blocked("provider_error");
}

async function candidates(reader: GmailReader, ids: string[], labelId: string | null) {
  const metas = (await reader.metadata(ids)).filter((m) => ids.includes(m.id));
  const seen = new Set<string>();
  const rows: { c: Omit<EnquiryCandidate, "alreadyImported">; receipt: string }[] = [];
  for (const m of metas) {
    try {
      const c = toCandidate(m, HOME_TRADES_MAILBOX, labelId);
      if (!c) continue;
      // Enquiries: one row per conversation. Engineering reports: one row per message.
      const key = c.lane === "engineering" ? `m:${m.id}` : `t:${m.threadId}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const receipt =
        c.lane === "engineering"
          ? await messageReceipt(HOME_TRADES_MAILBOX, m.id)
          : await sourceReceipt(HOME_TRADES_MAILBOX, m.threadId);
      rows.push({ c, receipt });
    } catch {
      // One unreadable message never hides the rest.
    }
  }
  return { rows, unreadable: new Set(ids).size - metas.length };
}

export type ReviewResult =
  | Blocked
  | {
      ok: true;
      mailbox: string;
      labelId: string | null;
      labels: { id: string; name: string }[];
      candidates: EnquiryCandidate[];
      /** Messages the mailbox listed but would not hand over this time. */
      unreadable: number;
      nextPageToken: string | null;
    };

export async function reviewEnquiries(d: IntakeDeps, labelIdIn: unknown, pageTokenIn?: unknown): Promise<ReviewResult> {
  const auth = await authorize(d);
  if ("ok" in auth) return auth;
  const labelId = isGmailId(labelIdIn) ? labelIdIn : null;
  const pageToken = isPageToken(pageTokenIn) ? pageTokenIn : null;
  try {
    const reader = await verifiedReader(d);
    const labels = await reader.userLabels();
    if (labelId && !labels.some((l) => l.id === labelId)) return blocked("provider_error");
    const page = await reader.listPage(reviewQuery(labelId), labelId, MAX_REVIEW, pageToken);
    const { rows, unreadable } = await candidates(reader, page.ids, labelId);
    const imported = new Set<string>();
    const leads = rows.filter((r) => r.c.lane === "enquiry").map((r) => r.receipt);
    if (leads.length) {
      const existing = await d.db.from("leads").select("source_receipt").in("source_receipt", leads);
      if (existing.error) return blocked("provider_error");
      for (const r of (existing.data as { source_receipt: string | null }[] | null) ?? []) imported.add(r.source_receipt ?? "");
    }
    const signals = rows.filter((r) => r.c.lane === "engineering").map((r) => r.receipt);
    if (signals.length && d.recorded) {
      // Unknown history shows a report as new; recording it twice is refused by the spine anyway.
      for (const k of await d.recorded(signals).catch(() => [])) imported.add(k);
    }
    return {
      ok: true,
      mailbox: HOME_TRADES_MAILBOX,
      labelId,
      labels,
      candidates: rows.map((r) => ({ ...r.c, alreadyImported: imported.has(r.receipt) })),
      unreadable,
      nextPageToken: page.next,
    };
  } catch (e) {
    return asBlocked(e);
  }
}

export type ImportResult =
  | Blocked
  | { ok: true; created: number; evidence: number; duplicates: number; refused: number; failed: number };

export async function importEnquiries(d: IntakeDeps, idsIn: unknown, labelIdIn: unknown, classifications?: Record<string, LeadClassification>): Promise<ImportResult> {
  const auth = await authorize(d);
  if ("ok" in auth) return auth;
  const requested = Array.isArray(idsIn) ? [...new Set(idsIn.filter(isGmailId))].slice(0, MAX_IMPORT) : [];
  const labelId = isGmailId(labelIdIn) ? labelIdIn : null;
  if (!requested.length) return { ok: true, created: 0, evidence: 0, duplicates: 0, refused: 0, failed: 0 };
  try {
    const reader = await verifiedReader(d);
    // Re-read from the mailbox: the browser's copy of a row is never what gets stored.
    const { rows } = await candidates(reader, requested, labelId);
    let created = 0;
    let evidence = 0;
    let duplicates = 0;
    let failed = 0;
    let notRouted = 0;
    for (const r of rows) {
      // Each message stands alone: one that cannot be saved is counted and the rest continue.
      try {
        if (r.c.lane === "engineering") {
          // An engineering report is evidence, never a lead.
          if (!d.record || !r.c.signal) {
            failed += 1;
            continue;
          }
          const out = await d.record({ receipt: r.receipt, signal: r.c.signal, occurredAt: r.c.receivedAt });
          if (out === "created") evidence += 1;
          else duplicates += 1;
          continue;
        }
        const classification = classifications?.[r.c.messageId];
        if (classifications && (!isLeadClassification(classification) || !isCommercialClassification(classification))) { notRouted += 1; continue; }
        const fields = leadFields(r.c);
        if (classification) fields.notes += ` · Classification: ${classification}`;
        const res = await d.db
          .from("leads")
          .insert({ ...fields, organisation_id: auth.orgId, source_receipt: r.receipt })
          .select("id")
          .single();
        if (res.error) {
          // 23505: the database already holds this conversation (re-import or a concurrent import).
          if (res.error.code === "23505") duplicates += 1;
          else failed += 1;
          continue;
        }
        created += 1;
        const id = (res.data as { id?: unknown } | null)?.id;
        if (typeof id === "string" && d.emit) {
          await d.emit({ leadId: id, receipt: r.receipt, occurredAt: r.c.receivedAt, ...(classification ? { classification } : {}) }).catch(() => undefined);
        }
      } catch {
        failed += 1;
      }
    }
    return { ok: true, created, evidence, duplicates, refused: requested.length - rows.length + notRouted, failed };
  } catch (e) {
    return asBlocked(e);
  }
}

export const INTAKE_EVENT_NAME = EMAIL_INTAKE_EVENT;
