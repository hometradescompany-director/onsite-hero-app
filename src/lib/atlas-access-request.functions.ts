import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  accessRequestSchema,
  assertAccessRequestOperator,
  saveAccessRequest,
  type AccessRequestRow,
} from "./atlas-access-request";

export const submitAtlasAccessRequest = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => accessRequestSchema.parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { notifyOwner } = await import("@lovable.dev/email-js");
    const resolveCommercialHub = data.commercialHubKey
      ? (await import("../modules/holons/commercial-provisioner.server")).findCommercialHubOffer
      : undefined;
    return saveAccessRequest(data, {
      resolveCommercialHub,
      id: () => crypto.randomUUID(),
      insert: async (row) => {
        const { error } = await supabaseAdmin.from("atlas_access_requests").insert(row);
        return !error;
      },
      notify: async (row) =>
        notifyOwner(
          {
            subject: "New Atlas access request",
            text: `Name: ${row.name}\nEmail: ${row.email}\nTeam: ${row.team}\n\n${row.message}\n\nView requests in Atlas: More → Access requests.`,
            replyTo: row.email,
          },
          { apiKey: process.env["LOVABLE_API_KEY"], idempotencyKey: `atlas-access-${row.id}` },
        ),
    });
  });

export const listAtlasAccessRequests = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ page: z.number().int().min(1).max(100000) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const roles = await Promise.all([
      context.supabase.rpc("has_role", { _user_id: context.userId, _role: "owner" }),
      context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" }),
    ]);
    assertAccessRequestOperator(roles);
    const offset = (data.page - 1) * 20;
    // Use the caller's RLS client, never privileged storage, for private reads.
    const {
      data: rows,
      error,
      count,
    } = await context.supabase
      .from("atlas_access_requests")
      .select("id,name,email,team,message,spam_suspected,created_at", { count: "exact" })
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(offset, offset + 19);
    if (error) throw new Error("Access requests could not be loaded. Please try again.");
    return { rows: (rows ?? []) as AccessRequestRow[], count: count ?? 0 };
  });
