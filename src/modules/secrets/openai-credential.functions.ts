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
            payload: {
              secret_ref: record.secretName,
              fingerprint: record.fingerprint,
              saved_at: record.savedAt,
              actor_email: email,
            },
          },
          { actorUserId: context.userId },
        );
      },
    });
  });

export interface OpenAiKeySaveRecord {
  savedAt: string;
  actorEmail: string | null;
  actorUserId: string | null;
  secretRef: string;
  fingerprint: string;
}

/** Recent key saves from the event log: who, when, reference, fingerprint. Admin or owner. */
export const listOpenAiKeySaves = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<OpenAiKeySaveRecord[]> => {
    const { requireCloudAdmin } = await import("@/modules/cloud/lib/console.server");
    await requireCloudAdmin(context.supabase as never, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("system_events")
      .select("occurred_at, actor_user_id, payload")
      .eq("name", "secret.provider_key.saved")
      .eq("cell_id", "OPENAI_API_KEY")
      .order("occurred_at", { ascending: false })
      .limit(10);
    if (error) throw new Error("Could not read the key save history.");
    return (data ?? []).map((r) => {
      const p = (r.payload ?? {}) as Record<string, unknown>;
      return {
        savedAt: String(p.saved_at ?? r.occurred_at),
        actorEmail: typeof p.actor_email === "string" ? p.actor_email : null,
        actorUserId: r.actor_user_id ?? null,
        secretRef: String(p.secret_ref ?? p.secretName ?? ""),
        fingerprint: String(p.fingerprint ?? ""),
      };
    });
  });
