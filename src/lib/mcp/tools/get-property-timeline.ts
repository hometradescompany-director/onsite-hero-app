import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { fail, ok, supabaseForUser, unauthenticated } from "../supabase";

export default defineTool({
  name: "get_property_timeline",
  title: "Get property timeline",
  description: "Return a property with its linked jobs, quotes and maintenance records — the property's living history.",
  inputSchema: {
    property_id: z.string().uuid().describe("The property id to load."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ property_id }, ctx) => {
    if (!ctx.isAuthenticated()) return unauthenticated();
    const supabase = supabaseForUser(ctx);

    const property = await supabase
      .from("properties")
      .select("id, address_line1, address_line2, suburb, state, postcode, property_type, roof_type, wall_type, storeys, construction_year, notes")
      .eq("id", property_id)
      .maybeSingle();
    if (property.error) return fail(property.error.message);
    if (!property.data) return fail("Property not found, or you do not have access to it.");

    const [jobs, quotes, maintenance] = await Promise.all([
      supabase
        .from("jobs")
        .select("id, title, status, scheduled_at, completed_at")
        .eq("property_id", property_id)
        .order("created_at", { ascending: false })
        .limit(50),
      supabase
        .from("quotes")
        .select("id, number, title, status, total, created_at")
        .eq("property_id", property_id)
        .order("created_at", { ascending: false })
        .limit(50),
      supabase
        .from("maintenance_records")
        .select("*")
        .eq("property_id", property_id)
        .limit(50),
    ]);

    const firstError = jobs.error ?? quotes.error ?? maintenance.error;
    if (firstError) return fail(firstError.message);

    return ok({
      property: property.data,
      jobs: jobs.data ?? [],
      quotes: quotes.data ?? [],
      maintenance_records: maintenance.data ?? [],
    });
  },
});
