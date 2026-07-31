import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { fail, ok, supabaseForUser, unauthenticated } from "../supabase";

export default defineTool({
  name: "create_lead",
  title: "Create lead",
  description: "Create a new lead in the pipeline. Use for inbound enquiries captured outside the Hub.",
  inputSchema: {
    title: z.string().trim().min(1).describe("Short description of the opportunity."),
    notes: z.string().trim().optional().describe("Any extra context about the enquiry."),
    source: z.string().trim().optional().describe("Where the lead came from, e.g. phone, referral."),
    value_estimate: z.number().optional().describe("Rough dollar value of the opportunity."),
    customer_id: z.string().uuid().optional().describe("Link to an existing customer."),
    property_id: z.string().uuid().optional().describe("Link to an existing property."),
  },
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  handler: async (input, ctx) => {
    if (!ctx.isAuthenticated()) return unauthenticated();
    const { data, error } = await supabaseForUser(ctx)
      .from("leads")
      .insert({
        title: input.title,
        notes: input.notes ?? null,
        source: input.source ?? null,
        value_estimate: input.value_estimate ?? null,
        customer_id: input.customer_id ?? null,
        property_id: input.property_id ?? null,
      })
      .select()
      .maybeSingle();
    return error ? fail(error.message) : ok(data);
  },
});
