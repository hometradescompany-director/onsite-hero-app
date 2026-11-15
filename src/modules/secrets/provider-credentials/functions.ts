import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type {
  BindingDisplayState,
  BindingStatus,
  CredentialProvider,
  CredentialProviderId,
  CredentialPurposeId,
} from "./catalog";
import type { ProviderCredentialState } from "./resolver.server";

type Sb = { rpc: (n: string, a: unknown) => any; from: (t: string) => any };

/** Cloud-console admin, the provider's roles, and stewardship of the active organisation. */
async function authorizeSteward(supabase: Sb, userId: string, provider?: CredentialProvider): Promise<string> {
  const { requireCloudAdmin } = await import("@/modules/cloud/lib/console.server");
  await requireCloudAdmin(supabase as never, userId);
  if (provider) {
    let allowed = false;
    for (const role of provider.allowedRoles) {
      const { data } = await supabase.rpc("has_role", { _user_id: userId, _role: role });
      if (data) { allowed = true; break; }
    }
    if (!allowed) throw new Error(`Forbidden: ${provider.allowedRoles.join(" or ")} role required for ${provider.label} credentials.`);
  }
  const { data: org } = await supabase.rpc("active_organisation_id", { _user_id: userId });
  if (!org) throw new Error("No active organisation: switch into the organisation that owns this credential first.");
  const { data: steward } = await supabase.rpc("can_steward_provider_credentials", { _org_id: org });
  if (!steward) throw new Error("Forbidden: owner or admin of the active organisation required.");
  return org as string;
}

export interface ProviderCredentialRow {
  id: string;
  provider: CredentialProviderId;
  purpose: CredentialPurposeId;
  credentialType: string;
  secretRef: string;
  fingerprint: string;
  createdAt: string;
  expiresAt: string;
  status: BindingStatus;
  displayState: BindingDisplayState;
  endedAt: string | null;
  ownedByYou: boolean;
  ownerUserId: string;
}

export interface ProviderCredentialRegistryView {
  organisationId: string;
  cloudIdentity: "workload_identity" | "service_account_key" | "connector_gateway" | "none";
  bindings: ProviderCredentialRow[];
}

/** References and fingerprints for the caller's active organisation. RLS scopes the rows. */
export const listProviderCredentials = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<ProviderCredentialRegistryView> => {
    const sb = context.supabase as unknown as Sb;
    const organisationId = await authorizeSteward(sb, context.userId);
    const { bindingDisplayState } = await import("./catalog");
    const { secretManagerTransport } = await import("../root.server");
    const { data, error } = await sb
      .from("provider_credential_bindings")
      .select("id, provider, purpose, credential_type, secret_ref, fingerprint, created_at, expires_at, status, ended_at, owner_user_id, organisation_id")
      .eq("organisation_id", organisationId)
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) throw new Error("Could not read the credential registry.");
    const now = new Date();
    return {
      organisationId,
      cloudIdentity: secretManagerTransport(),
      bindings: ((data ?? []) as Record<string, string | null>[]).map((r) => ({
        id: r.id!,
        provider: r.provider as CredentialProviderId,
        purpose: r.purpose as CredentialPurposeId,
        credentialType: r.credential_type!,
        secretRef: r.secret_ref!,
        fingerprint: r.fingerprint!,
        createdAt: r.created_at!,
        expiresAt: r.expires_at!,
        status: r.status as BindingStatus,
        displayState: bindingDisplayState(r.status as BindingStatus, r.expires_at!, now),
        endedAt: r.ended_at ?? null,
        ownedByYou: r.owner_user_id === context.userId,
        ownerUserId: r.owner_user_id!,
      })),
    };
  });

/** Write-only. The value goes to Secret Manager; the response carries reference + fingerprint. */
export const saveProviderCredentialFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { provider: string; purpose: string; key: string; expiresInDays?: number }) => ({
    provider: typeof i?.provider === "string" ? i.provider : "",
    purpose: typeof i?.purpose === "string" ? i.purpose : "",
    key: typeof i?.key === "string" ? i.key : "",
    expiresInDays: typeof i?.expiresInDays === "number" ? i.expiresInDays : undefined,
  }))
  .handler(async ({ data, context }) => {
    const sb = context.supabase as unknown as Sb;
    const { saveProviderCredential } = await import("./service.server");
    const { createSecretManagerSecret, secretManagerTransport } = await import("../root.server");
    let organisationId: string | null = null;
    return saveProviderCredential(
      { provider: data.provider, purpose: data.purpose, value: data.key, expiresInDays: data.expiresInDays },
      {
        authorize: async (provider) => { organisationId = await authorizeSteward(sb, context.userId, provider); },
        activeOrganisationId: async () => organisationId,
        transport: secretManagerTransport,
        projectId: () => process.env["GOOGLE_CLOUD_PROJECT"] ?? null,
        write: createSecretManagerSecret,
        register: async (r) => {
          const { data: id, error } = await sb.rpc("register_provider_credential_binding", {
            _provider: r.provider,
            _purpose: r.purpose,
            _credential_type: r.credentialType,
            _fingerprint: r.fingerprint,
            _expires_at: r.expiresAt,
          });
          if (error || !id) throw new Error("register failed");
          return { id: id as string };
        },
      },
    );
  });

/** One-way: active -> revoked, inside the caller's active organisation only. */
export const revokeProviderCredentialFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { bindingId: string }) => {
    const id = typeof i?.bindingId === "string" ? i.bindingId : "";
    if (!/^[0-9a-f-]{36}$/.test(id)) throw new Error("Invalid binding id.");
    return { bindingId: id };
  })
  .handler(async ({ data, context }) => {
    const sb = context.supabase as unknown as Sb;
    const organisationId = await authorizeSteward(sb, context.userId);
    const { data: rows, error } = await sb
      .from("provider_credential_bindings")
      .update({ status: "revoked" })
      .eq("id", data.bindingId)
      .eq("organisation_id", organisationId)
      .eq("status", "active")
      .select("id");
    if (error) throw new Error("Could not revoke the credential.");
    if (!rows || rows.length !== 1) throw new Error("No active credential with that id in your organisation.");
    return { revoked: true as const, bindingId: data.bindingId };
  });

/** Server-side retrieval check. Returns a state only; the value never leaves the server. */
export const checkProviderCredentialFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { bindingId: string }) => {
    const id = typeof i?.bindingId === "string" ? i.bindingId : "";
    if (!/^[0-9a-f-]{36}$/.test(id)) throw new Error("Invalid binding id.");
    return { bindingId: id };
  })
  .handler(async ({ data, context }): Promise<{ bindingId: string; state: ProviderCredentialState }> => {
    const sb = context.supabase as unknown as Sb;
    const organisationId = await authorizeSteward(sb, context.userId);
    const { data: row } = await sb
      .from("provider_credential_bindings")
      .select("id, organisation_id, provider, purpose, secret_ref, fingerprint, expires_at, status")
      .eq("id", data.bindingId)
      .eq("organisation_id", organisationId)
      .maybeSingle();
    if (!row) throw new Error("No credential with that id in your organisation.");
    const { resolveProviderCredential } = await import("./resolver.server");
    const { readSecretManager, secretManagerTransport } = await import("../root.server");
    const r = await resolveProviderCredential(
      { organisationId, provider: row.provider, purpose: row.purpose },
      {
        loadActiveBinding: async () => ({
          id: row.id, organisationId: row.organisation_id, provider: row.provider, purpose: row.purpose,
          secretRef: row.secret_ref, fingerprint: row.fingerprint, expiresAt: row.expires_at, status: row.status,
        }),
        transport: secretManagerTransport,
        read: readSecretManager,
      },
    );
    return { bindingId: row.id, state: r.state };
  });
