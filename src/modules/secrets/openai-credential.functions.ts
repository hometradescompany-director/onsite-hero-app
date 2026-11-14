import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export interface OpenAiCredentialStatus {
  present: boolean;
  source: string;
  state: string;
  cloudIdentity: "workload_identity" | "service_account_key" | "connector_gateway" | "none";
  remainingAction: string | null;
}

/** Presence/source only. Admin or owner. */
export const getOpenAiCredentialStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<OpenAiCredentialStatus> => {
    const { requireCloudAdmin } = await import("@/modules/cloud/lib/console.server");
    await requireCloudAdmin(context.supabase as never, context.userId);
    const { resolveSecret } = await import("./resolver.server");
    const { secretManagerTransport } = await import("./root.server");
    const { receipt } = await resolveSecret("OPENAI_API_KEY");
    return {
      present: receipt.fingerprint !== null,
      source: receipt.source,
      state: receipt.state,
      cloudIdentity: secretManagerTransport(),
      remainingAction: receipt.remainingAction,
    };
  });

/** Write-only. Same-origin POST via the server-function RPC with bearer auth. */
export const setOpenAiCredential = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { key: string }) => ({ key: typeof i?.key === "string" ? i.key : "" }))
  .handler(async ({ data, context }) => {
    const { requireCloudAdmin } = await import("@/modules/cloud/lib/console.server");
    const { saveOpenAiCredential } = await import("./openai-credential.server");
    return saveOpenAiCredential(data.key, {
      authorize: () => requireCloudAdmin(context.supabase as never, context.userId),
      audit: async (record) => {
        const { adminEmitEvents } = await import("@/modules/steward/lib/admin-emit");
        const email = (context.claims as { email?: string } | undefined)?.email ?? null;
        await adminEmitEvents(
          {
            name: "secret.provider_key.saved",
            pillar: "steward",
            cellKind: "secret_descriptor",
            cellId: record.descriptorId,
            payload: { ...record, actor_email: email },
          },
          { actorUserId: context.userId },
        );
      },
    });
  });
