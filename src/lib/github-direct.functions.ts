import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { GitHubProbeSchema } from "@/modules/software/github-direct";

export const probeAtlasGitHub = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => GitHubProbeSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { requireGitHubOwner, probeGitHubDirect, GITHUB_ATLAS_SECRET_NAME } = await import("@/modules/software/github-direct.server");
    const { readSecretManager } = await import("@/modules/secrets/root.server");
    return probeGitHubDirect(data, {
      authorize: () => requireGitHubOwner(context.supabase, context.userId),
      read: () => readSecretManager(GITHUB_ATLAS_SECRET_NAME), fetch,
    });
  });

export const saveAtlasGitHubToken = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ token: z.string().max(500), dryRun: z.boolean(), confirmed: z.boolean() }).strict().parse(input))
  .handler(async ({ data, context }) => {
    const { requireGitHubOwner, saveGitHubDirectToken } = await import("@/modules/software/github-direct.server");
    const { createSecretManagerSecret } = await import("@/modules/secrets/root.server");
    return saveGitHubDirectToken(data, {
      authorize: () => requireGitHubOwner(context.supabase, context.userId), write: createSecretManagerSecret,
      audit: async () => {
        const { adminEmitEvents } = await import("@/modules/steward/lib/admin-emit");
        return adminEmitEvents({
          name: "secret.provider_key.saved", pillar: "steward", cellKind: "secret_descriptor", cellId: "GITHUB_ATLAS_TOKEN",
          payload: { secret_ref: "atlas-github-api-token", saved_at: new Date().toISOString(), source: "secret_manager" },
        }, { actorUserId: context.userId });
      },
    });
  });