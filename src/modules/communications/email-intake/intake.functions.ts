// Home Trades email intake — server functions. Each one requires a signed-in
// caller and then re-checks staff authority and mailbox identity itself.
import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { gmailReader } from "./gmail.server";
import { LEAD_CLASSIFICATIONS } from "./policy";
import { mailboxTransport, openMail, prepareReply, sendReply } from "./mail-client.server";
import { importEnquiries, reviewEnquiries, INTAKE_EVENT_NAME, type IntakeDb } from "./intake.server";

const gmailId = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/);

export const reviewEmailEnquiries = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({ labelId: gmailId.nullable(), pageToken: z.string().regex(/^[A-Za-z0-9_-]{1,512}$/).nullable().optional() }).parse(d),
  )
  .handler(async ({ data, context }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    return reviewEnquiries(
      {
        db: context.supabase as unknown as IntakeDb,
        userId: context.userId,
        gmail: () => gmailReader(),
        recorded: async (receipts) => (await import("./evidence.server")).recordedSignals(receipts),
      },
      data.labelId,
      data.pageToken ?? null,
    );
  });

export const importEmailEnquiries = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({ messageIds: z.array(gmailId).min(1).max(50), labelId: gmailId.nullable(), classifications: z.array(z.object({ messageId: gmailId, category: z.enum(LEAD_CLASSIFICATIONS) })).max(50).optional() }).parse(d),
  )
  .handler(async ({ data, context }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    const userId = context.userId;
    return importEnquiries(
      {
        db: context.supabase as unknown as IntakeDb,
        userId,
        gmail: () => gmailReader(),
        record: async (e) => (await import("./evidence.server")).recordSignal(e, userId),
        emit: async ({ leadId, receipt, occurredAt, classification }) => {
          const { adminEmitEvents } = await import("@/modules/steward/lib/admin-emit");
          await adminEmitEvents(
            {
              name: INTAKE_EVENT_NAME,
              pillar: "communications",
              cellKind: "lead",
              cellId: leadId,
              payload: { lead_id: leadId, source: "gmail", source_receipt: receipt, intake: "operator_approved", ...(classification ? { classification } : {}) },
              ...(occurredAt ? { occurredAt } : {}),
              dedupKey: `email-lead:${receipt}`,
            },
            { actorUserId: userId },
          );
        },
      },
      data.messageIds,
      data.labelId,
      data.classifications ? Object.fromEntries(data.classifications.map(c => [c.messageId, c.category])) : undefined,
    );
  });

/** Recorded engineering reports, read with the caller's own access after a staff check. */
export const listRecordedEngineeringReports = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ offset: z.number().int().min(0).max(100_000) }).parse(d))
  .handler(async ({ data, context }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    const { listRecorded } = await import("./evidence.server");
    return listRecorded(context.supabase as unknown as Parameters<typeof listRecorded>[0], context.userId, data.offset);
  });

function clientDeps(context: { supabase: unknown; userId: string }) {
  return {
    db: context.supabase as IntakeDb, userId: context.userId, gmail: () => gmailReader(),
    transport: () => mailboxTransport(),
    enabled: process.env.ATLAS_EMAIL_REPLY_ENABLED === "true",
    key: process.env.ATLAS_EMAIL_REPLY_SIGNING_KEY,
    claim: async (receipt: string) => {
      const { adminEmitEvents } = await import("@/modules/steward/lib/admin-emit");
      return (await adminEmitEvents({ name: "communication.email.send_requested", pillar: "communications", cellKind: "communication", payload: { source_receipt: receipt }, dedupKey: "email-send-claim:" + receipt }, { actorUserId: context.userId })) === 1;
    },
    recordSent: async (receipt: string) => {
      const { adminEmitEvents } = await import("@/modules/steward/lib/admin-emit");
      return (await adminEmitEvents({ name: "communication.email.sent", pillar: "communications", cellKind: "communication", payload: { source_receipt: receipt, provider_confirmed: true }, dedupKey: "email-sent:" + receipt }, { actorUserId: context.userId })) === 1;
    },
  };
}
const selectedMail = z.object({ messageId: gmailId, labelId: gmailId.nullable() });
export const openEmailMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => selectedMail.parse(d))
  .handler(async ({ data, context }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    try { return await openMail(clientDeps(context), data.messageId, data.labelId); }
    catch { throw new Error("Message could not be opened or access was refused."); }
  });

export const prepareEmailReply = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => selectedMail.extend({ body: z.string().trim().min(1).max(20_000) }).parse(d))
  .handler(async ({ data, context }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    try { return await prepareReply(clientDeps(context), data.messageId, data.labelId, data.body); }
    catch { throw new Error("Reply draft could not be verified. Check Gmail drafts before trying again."); }
  });

export const sendEmailReply = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ token: z.string().min(1).max(4096) }).parse(d))
  .handler(async ({ data, context }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    try { return await sendReply(clientDeps(context), data.token); }
    catch { throw new Error("Reply not confirmed. Check Gmail drafts and sent mail before retrying."); }
  });
