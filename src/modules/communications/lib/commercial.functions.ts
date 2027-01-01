import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

type Context = { supabase: SupabaseClient<Database>; userId: string };

async function authorize({ supabase, userId }: Context) {
  const expected = process.env.ATLAS_COMMERCIAL_ORG_ID;
  if (!expected || !userId) throw new Error("Commercial access is not commissioned.");
  const [org, owner, admin] = await Promise.all([
    supabase.rpc("active_organisation_id", { _user_id: userId }),
    supabase.rpc("has_role", { _user_id: userId, _role: "owner" }),
    supabase.rpc("has_role", { _user_id: userId, _role: "admin" }),
  ]);
  if (
    org.error ||
    owner.error ||
    admin.error ||
    org.data !== expected ||
    (owner.data !== true && admin.data !== true)
  )
    throw new Error("Commercial access refused.");
  setResponseHeader("Cache-Control", "private, no-store");
}

const provider = z.enum(["explee", "brevo"]);

export const listCommercialCampaigns = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) => z.object({ provider }).parse(raw))
  .handler(async ({ data, context }) => {
    await authorize(context);
    const { expleeClient, brevoClient, ProviderBlocked } =
      await import("./commercial-providers.server");
    try {
      const client =
        data.provider === "explee"
          ? expleeClient(process.env.EXPLEE_API_KEY ?? "", process.env.EXPLEE_PROJECT_ID ?? "")
          : brevoClient(process.env.BREVO_API_KEY ?? "");
      return { ok: true as const, campaigns: await client.list() };
    } catch (error) {
      return {
        ok: false as const,
        block: error instanceof ProviderBlocked ? error.block : "provider_error",
      };
    }
  });

export const checkCommercialTransport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) => z.object({ provider: z.enum(["apollo", "telnyx"]) }).parse(raw))
  .handler(async ({ data, context }) => {
    await authorize(context);
    const { checkApollo, checkTelnyx, ProviderBlocked } =
      await import("./commercial-providers.server");
    try {
      if (data.provider === "apollo") await checkApollo(process.env.APOLLO_API_KEY ?? "");
      else await checkTelnyx(process.env.TELNYX_API_KEY ?? "");
      return { ok: true as const };
    } catch (error) {
      return {
        ok: false as const,
        block: error instanceof ProviderBlocked ? error.block : "provider_error",
      };
    }
  });

async function managedOutlook() {
  const { outlookManagedReader } = await import("./commercial-providers.server");
  return outlookManagedReader(
    process.env.ATLAS_OUTLOOK_PRINCIPAL_ID ?? "",
    process.env.LOVABLE_API_KEY ?? "",
    process.env.MICROSOFT_OUTLOOK_API_KEY ?? "",
  );
}

export const listCommercialOutlook = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await authorize(context);
    const { ProviderBlocked } = await import("./commercial-providers.server");
    try {
      return { ok: true as const, messages: await (await managedOutlook()).list() };
    } catch (error) {
      return {
        ok: false as const,
        block: error instanceof ProviderBlocked ? error.block : "provider_error",
      };
    }
  });

export const openCommercialOutlook = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) => z.object({ messageId: z.string().min(1).max(1024) }).parse(raw))
  .handler(async ({ context, data }) => {
    await authorize(context);
    const { ProviderBlocked } = await import("./commercial-providers.server");
    try {
      return {
        ok: true as const,
        message: await (await managedOutlook()).open(data.messageId),
      };
    } catch (error) {
      return {
        ok: false as const,
        block: error instanceof ProviderBlocked ? error.block : "provider_error",
      };
    }
  });
