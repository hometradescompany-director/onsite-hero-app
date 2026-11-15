import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { KeyRound } from "lucide-react";
import { toast } from "sonner";

import { HtcCard } from "@/components/htc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  CREDENTIAL_PROVIDERS,
  CREDENTIAL_PROVIDER_IDS,
  CREDENTIAL_PURPOSE_LABELS,
  DEFAULT_EXPIRY_DAYS,
  MAX_EXPIRY_DAYS,
  type CredentialProviderId,
  type CredentialPurposeId,
} from "@/modules/secrets/provider-credentials/catalog";
import {
  checkProviderCredentialFn,
  listProviderCredentials,
  revokeProviderCredentialFn,
  saveProviderCredentialFn,
} from "@/modules/secrets/provider-credentials/functions";

const QK = ["provider-credentials"];

/** Tenant-scoped provider keys. Write-only: values are never read back, stored in the browser or shown. */
export function ProviderCredentialsCard() {
  const qc = useQueryClient();
  const list = useServerFn(listProviderCredentials);
  const save = useServerFn(saveProviderCredentialFn);
  const revoke = useServerFn(revokeProviderCredentialFn);
  const check = useServerFn(checkProviderCredentialFn);
  const [provider, setProvider] = useState<CredentialProviderId>("openai");
  const [purpose, setPurpose] = useState<CredentialPurposeId>("companion_chat");
  const [days, setDays] = useState(String(DEFAULT_EXPIRY_DAYS));
  const [value, setValue] = useState("");
  const [checks, setChecks] = useState<Record<string, string>>({});
  const registry = useQuery({ queryKey: QK, queryFn: () => list(), retry: false });
  const p = CREDENTIAL_PROVIDERS[provider];

  const saveM = useMutation({
    mutationFn: () => save({ data: { provider, purpose, key: value, expiresInDays: Number(days) } }),
    onSuccess: (r) => {
      toast.success(`${p.label} key saved. Fingerprint ${r.fingerprint}.`);
      qc.invalidateQueries({ queryKey: QK });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Could not save the key."),
    onSettled: () => setValue(""),
  });
  const revokeM = useMutation({
    mutationFn: (bindingId: string) => revoke({ data: { bindingId } }),
    onSuccess: () => { toast.success("Credential revoked."); qc.invalidateQueries({ queryKey: QK }); },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Could not revoke."),
  });
  const checkM = useMutation({
    mutationFn: (bindingId: string) => check({ data: { bindingId } }),
    onSuccess: (r) => setChecks((c) => ({ ...c, [r.bindingId]: r.state.replace(/_/g, " ") })),
    onError: (e) => toast.error(e instanceof Error ? e.message : "Could not check."),
  });

  const blocked = registry.isError || saveM.isPending;
  return (
    <HtcCard className="p-4 space-y-3">
      <div className="flex items-center gap-2 font-medium">
        <KeyRound className="h-4 w-4" /> Provider credentials for this organisation
      </div>
      <p className="text-sm text-muted-foreground">
        {registry.isError
          ? registry.error instanceof Error ? registry.error.message : "Only owners and admins of the active organisation can manage these."
          : registry.data
            ? `Values stay in Google Secret Manager; Atlas keeps only references and fingerprints. Cloud identity: ${registry.data.cloudIdentity}. Companion chat does not read these yet; it still uses the key above.`
            : "Checking…"}
      </p>
      <form
        className="flex flex-wrap gap-2"
        autoComplete="off"
        onSubmit={(e) => { e.preventDefault(); if (value) saveM.mutate(); }}
      >
        <Select value={provider} onValueChange={(v) => { setProvider(v as CredentialProviderId); setValue(""); }} disabled={blocked}>
          <SelectTrigger className="w-40" aria-label="Provider"><SelectValue /></SelectTrigger>
          <SelectContent>
            {CREDENTIAL_PROVIDER_IDS.map((id) => <SelectItem key={id} value={id}>{CREDENTIAL_PROVIDERS[id].label}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={purpose} onValueChange={(v) => setPurpose(v as CredentialPurposeId)} disabled={blocked}>
          <SelectTrigger className="w-40" aria-label="Purpose"><SelectValue /></SelectTrigger>
          <SelectContent>
            {p.purposes.map((id) => <SelectItem key={id} value={id}>{CREDENTIAL_PURPOSE_LABELS[id]}</SelectItem>)}
          </SelectContent>
        </Select>
        <Input
          className="w-28"
          type="number"
          min={1}
          max={MAX_EXPIRY_DAYS}
          aria-label="Expires after days"
          value={days}
          onChange={(e) => setDays(e.target.value)}
          disabled={blocked}
        />
        <Input
          className="flex-1 min-w-48"
          type="password"
          name="provider-credential-entry"
          autoComplete="new-password"
          spellCheck={false}
          aria-label={`${p.label} API key`}
          placeholder={p.shapeHint}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          disabled={blocked}
        />
        <Button type="submit" disabled={!value || blocked}>{saveM.isPending ? "Saving…" : "Save key"}</Button>
      </form>
      <p className="text-xs text-muted-foreground">Expiry in days (suggested {DEFAULT_EXPIRY_DAYS}, at most {MAX_EXPIRY_DAYS}).</p>
      {registry.data && registry.data.bindings.length > 0 ? (
        <ul className="space-y-1 text-xs text-muted-foreground">
          {registry.data.bindings.map((b) => (
            <li key={b.id} className="flex flex-wrap items-center gap-x-2 break-all">
              <span>{CREDENTIAL_PROVIDERS[b.provider]?.label ?? b.provider} · {CREDENTIAL_PURPOSE_LABELS[b.purpose] ?? b.purpose}</span>
              <span>· {b.displayState}</span>
              <span>· saved {new Date(b.createdAt).toLocaleDateString()} by {b.ownedByYou ? "you" : b.ownerUserId.slice(0, 8)}</span>
              <span>· expires {new Date(b.expiresAt).toLocaleDateString()}</span>
              <span className="font-mono">· {b.fingerprint}</span>
              {checks[b.id] ? <span>· check: {checks[b.id]}</span> : null}
              {b.displayState === "active" ? (
                <>
                  <Button type="button" variant="ghost" size="sm" disabled={checkM.isPending} onClick={() => checkM.mutate(b.id)}>Check</Button>
                  <Button type="button" variant="ghost" size="sm" disabled={revokeM.isPending} onClick={() => revokeM.mutate(b.id)}>Revoke</Button>
                </>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
    </HtcCard>
  );
}
