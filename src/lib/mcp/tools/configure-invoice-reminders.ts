import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { fail, ok, requireStaff, supabaseForUser, unauthenticated } from "./job-write-helpers";

const CHANNELS = ["email", "sms", "whatsapp", "portal"] as const;

export default defineTool({
  name: "configure_invoice_reminders",
  title: "Configure invoice reminders",
  description:
    "View or change the automated unpaid-invoice reminder schedule: which days relative to the due date reminders " +
    "fire on (negative = before due, 0 = on due date, positive = days overdue), the delivery channel, the message " +
    "template, the maximum number of reminders and the minimum balance worth chasing. Staff only for changes.",
  inputSchema: {
    action: z.enum(["list", "create", "update", "deactivate"]).default("list"),
    policy_id: z.string().uuid().optional().describe("Policy to update or deactivate."),
    name: z.string().trim().min(1).max(120).optional(),
    offsets_days: z
      .array(z.number().int().min(-90).max(365))
      .min(1)
      .max(12)
      .optional()
      .describe("Days relative to the due date, e.g. [-3, 0, 7, 14]."),
    channel: z.enum(CHANNELS).optional(),
    template_body: z
      .string()
      .trim()
      .min(10)
      .optional()
      .describe(
        "Message template. Placeholders: {{customer_name}}, {{invoice_number}}, {{invoice_total}}, " +
          "{{balance_due}}, {{due_date}}, {{days_overdue}}, {{due_phrase}}, {{portal_link}}.",
      ),
    max_reminders: z.number().int().min(1).max(12).optional(),
    min_balance: z.number().min(0).optional().describe("Skip invoices whose balance is below this amount."),
    is_active: z.boolean().optional(),
  },
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  handler: async (input, ctx) => {
    if (!ctx.isAuthenticated()) return unauthenticated();
    const supabase = supabaseForUser(ctx);
    const { action, policy_id, offsets_days } = input;

    if (action === "list") {
      const { data, error } = await supabase
        .from("invoice_reminder_policies")
        .select("*")
        .order("created_at", { ascending: true });
      if (error) return fail(error.message);
      return ok({ policies: data ?? [] });
    }

    const denial = await requireStaff(supabase, ctx.getUserId());
    if (denial) return fail(denial);

    const sortedOffsets = offsets_days ? [...new Set(offsets_days)].sort((a, b) => a - b) : undefined;

    if (action === "create") {
      if (!input.name || !input.template_body) return fail("name and template_body are required when creating a policy.");
      const { data, error } = await supabase
        .from("invoice_reminder_policies")
        .insert({
          name: input.name,
          template_body: input.template_body,
          offsets_days: sortedOffsets ?? [-3, 0, 7, 14],
          channel: input.channel ?? "email",
          max_reminders: input.max_reminders ?? (sortedOffsets?.length ?? 4),
          min_balance: input.min_balance ?? 0,
          is_active: input.is_active ?? true,
          created_by: ctx.getUserId() ?? null,
        })
        .select()
        .maybeSingle();
      if (error) return fail(error.message);
      return ok({ created: data });
    }

    if (!policy_id) return fail("policy_id is required for update and deactivate.");

    const patch: Record<string, unknown> =
      action === "deactivate"
        ? { is_active: false }
        : {
            ...(input.name !== undefined ? { name: input.name } : {}),
            ...(input.template_body !== undefined ? { template_body: input.template_body } : {}),
            ...(sortedOffsets !== undefined ? { offsets_days: sortedOffsets } : {}),
            ...(input.channel !== undefined ? { channel: input.channel } : {}),
            ...(input.max_reminders !== undefined ? { max_reminders: input.max_reminders } : {}),
            ...(input.min_balance !== undefined ? { min_balance: input.min_balance } : {}),
            ...(input.is_active !== undefined ? { is_active: input.is_active } : {}),
          };

    if (Object.keys(patch).length === 0) return fail("Nothing to update: pass at least one field.");

    const { data, error } = await supabase
      .from("invoice_reminder_policies")
      .update(patch)
      .eq("id", policy_id)
      .select()
      .maybeSingle();
    if (error) return fail(error.message);
    if (!data) return fail("Policy not found, or your role may not change it.");
    return ok({ updated: data, changed: Object.keys(patch) });
  },
});
