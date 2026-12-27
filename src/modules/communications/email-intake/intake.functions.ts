// Home Trades email intake — server functions. Each one requires a signed-in
// caller and then re-checks staff authority and mailbox identity itself.
import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { gmailReader } from "./gmail.server";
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
    z.object({ messageIds: z.array(gmailId).min(1).max(50), labelId: gmailId.nullable() }).parse(d),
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
        emit: async ({ leadId, receipt, occurredAt }) => {
          const { adminEmitEvents } = await import("@/modules/steward/lib/admin-emit");
          await adminEmitEvents(
            {
              name: INTAKE_EVENT_NAME,
              pillar: "communications",
              cellKind: "lead",
              cellId: leadId,
              payload: { lead_id: leadId, source: "gmail", source_receipt: receipt, intake: "operator_approved" },
              ...(occurredAt ? { occurredAt } : {}),
              dedupKey: `email-lead:${receipt}`,
            },
            { actorUserId: userId },
          );
        },
      },
      data.messageIds,
      data.labelId,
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
