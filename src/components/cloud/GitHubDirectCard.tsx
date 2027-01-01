import { forwardRef, useState, type HTMLAttributes } from "react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { probeAtlasGitHub, saveAtlasGitHubToken } from "@/lib/github-direct.functions";
import { probeAtlasGitHubConnector } from "@/lib/github-connector.functions";
import { saveAtlasGitHubApp, beginAtlasGitHubAuthorization, completeAtlasGitHubAuthorization, getAtlasGitHubDelegatedStatus, probeAtlasGitHubDelegated } from "@/lib/github-delegated.functions";
import { githubAppSetupPlan } from "@/modules/software/github-delegated";
import { ATLAS_GITHUB_REPOSITORY, type GitHubProbeInput } from "@/modules/software/github-direct";

export interface GitHubDirectCardProps extends HTMLAttributes<HTMLDivElement> {}

/** Atlas-only owner setup; not part of the portable library or its public barrel. */
export const GitHubDirectCard = forwardRef<HTMLDivElement, GitHubDirectCardProps>(function GitHubDirectCard({ className, ...props }, ref) {
  const saveApp = useServerFn(saveAtlasGitHubApp);
  const begin = useServerFn(beginAtlasGitHubAuthorization);
  const complete = useServerFn(completeAtlasGitHubAuthorization);
  const getStatus = useServerFn(getAtlasGitHubDelegatedStatus);
  const connectorProbe = useServerFn(probeAtlasGitHubConnector);
  const delegatedProbe = useServerFn(probeAtlasGitHubDelegated);
  const [path, setPath] = useState<"A" | "B" | "C">("C");
  const [clientId, setClientId] = useState("");
  const [clientSecret, setClientSecret] = useState("");
  const [appPreview, setAppPreview] = useState(false);
  const [appConfirmed, setAppConfirmed] = useState(false);
  const setupPlan = githubAppSetupPlan();
  const setupMutation = useMutation({ retry: false, mutationFn: (dryRun: boolean) => saveApp({ data: { clientId, clientSecret, dryRun, confirmed: !dryRun && appPreview && appConfirmed } }),
    onSuccess: result => { setAppPreview(result.dryRun); if (!result.dryRun) { setClientSecret(""); setAppConfirmed(false); } },
    onError: () => { setClientSecret(""); setAppPreview(false); setAppConfirmed(false); } });
  const beginMutation = useMutation({ mutationFn: () => begin({}), onSuccess: result => { window.location.assign(result.url); } });
  const completeMutation = useMutation({ mutationFn: () => complete({}) });
  const statusMutation = useMutation({ mutationFn: () => getStatus({}) });
  const save = useServerFn(saveAtlasGitHubToken);
  const probe = useServerFn(probeAtlasGitHub);
  const [token, setToken] = useState("");
  const [previewed, setPreviewed] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [revision, setRevision] = useState("main");
  const saveMutation = useMutation({
    mutationFn: (dryRun: boolean) => save({ data: { token, dryRun, confirmed: !dryRun && confirmed && previewed } }),
    onSuccess: (result) => { setPreviewed(result.dryRun); if (result.saved) { setToken(""); setConfirmed(false); } },
    onError: () => { setToken(""); setPreviewed(false); setConfirmed(false); },
  });
  const probeMutation = useMutation({ mutationFn: (operation: GitHubProbeInput["operation"]) => (path === "A" ? probe : path === "B" ? connectorProbe : delegatedProbe)({ data: { operation, ref: revision } }) });
  const busy = saveMutation.isPending || probeMutation.isPending || setupMutation.isPending || beginMutation.isPending || completeMutation.isPending || statusMutation.isPending;
  return <section ref={ref} className={cn("m-4 rounded-xl border border-border bg-card p-4 space-y-3", className)} aria-label="Direct GitHub connection" {...props}>
    <h2 className="font-semibold">Atlas GitHub connections</h2>
    <label className="block text-sm">GitHub connection path
      <select className="block w-full rounded-md border border-border bg-background p-2" value={path} disabled={busy} onChange={event => { setPath(event.target.value as "A" | "B" | "C"); probeMutation.reset(); }}>
        <option value="A">Path A — direct platform token (preserved)</option>
        <option value="B">Path B — workspace connector</option>
        <option value="C">Path C — native GitHub App authorization</option>
      </select>
    </label>
    <p className="text-sm text-muted-foreground">Explicit selection only; no automatic fallback. All paths are read-only and do not replace Atlas Google sign-in.</p>
    {path === "C" && <div className="space-y-3" aria-label="Native delegated GitHub authorization">
      <h3 className="font-medium">Connect GitHub without a personal access token</h3>
      <p className="text-sm text-muted-foreground">GitHub handles browser authentication. Atlas verifies hometradescompany-director, canonical Atlas repository access and the original Atlas owner/admin before storing expiring credentials in Secret Manager.</p>
      <details className="text-sm space-y-2"><summary className="cursor-pointer">GitHub App owner setup</summary>
        <p>Register a GitHub App at <a className="underline" href="https://github.com/settings/apps/new" target="_blank" rel="noreferrer">GitHub App settings</a>. Name: Atlas Native GitHub Authorization (choose an available name). Homepage: https://endless-technologies.tech.</p>
        <p>Install only on {setupPlan.repository}. Repository permissions: {setupPlan.permissions.join("; ")}. No write or account permissions. Disable webhooks, keep expiring user tokens enabled, and leave automatic user authorization during installation off. Device flow is not required.</p>
        <p>Register these exact user authorization callback URLs (not webhook URLs). Use the matching Atlas domain for connection and return:</p>
        <ul className="space-y-1 break-all">{setupPlan.callbacks.map(url => <li key={url}><code>{url}</code></li>)}</ul>
        <p>Publish the callback before authorizing on a published domain. For local testing only, add http://localhost:8080/api/public/github/authorize-callback.</p>
        <p>Copy the app Client ID and generate its Client secret in GitHub settings. Enter them here, never in chat. These are app registration credentials, not a PAT; access and refresh tokens are obtained automatically.</p>
        <form className="space-y-2" autoComplete="off" onSubmit={event => { event.preventDefault(); setupMutation.mutate(true); }}>
          <label className="block">GitHub App Client ID<Input value={clientId} disabled={busy} onChange={event => { setClientId(event.target.value); setAppPreview(false); setAppConfirmed(false); setupMutation.reset(); }} /></label>
          <label className="block">GitHub App Client secret<Input type="password" autoComplete="new-password" spellCheck={false} value={clientSecret} disabled={busy} onChange={event => { setClientSecret(event.target.value); setAppPreview(false); setAppConfirmed(false); setupMutation.reset(); }} /></label>
          <Button type="submit" variant="outline" disabled={busy || !clientId || !clientSecret}>Preview app configuration</Button>
          {appPreview && <label className="flex items-center gap-2"><input type="checkbox" checked={appConfirmed} onChange={event => setAppConfirmed(event.target.checked)} disabled={busy} />I confirm this app configuration and read-only permission plan.</label>}
          <Button type="button" disabled={busy || !appPreview || !appConfirmed} onClick={() => setupMutation.mutate(false)}>Save GitHub App configuration</Button>
        </form>
      </details>
      <div className="flex flex-wrap gap-2">
        <Button type="button" disabled={busy} onClick={() => beginMutation.mutate()}>Connect GitHub</Button>
        <Button type="button" variant="outline" disabled={busy} onClick={() => completeMutation.mutate()}>Complete GitHub connection</Button>
        <Button type="button" variant="outline" disabled={busy} onClick={() => statusMutation.mutate()}>Check delegated connection</Button>
      </div>
      <p className="text-xs text-muted-foreground">After GitHub returns you here, choose Complete GitHub connection while signed in to the same Atlas account. Expired credentials renew only when you request inspection; no idle polling. An expired refresh token requires reconnecting.</p>
      {setupMutation.data && <p role="status">{setupMutation.data.outcome === "saved" ? `App configuration saved and read back. Audit ${setupMutation.data.auditRecorded ? "recorded" : "not acknowledged; do not repeat the save"}.` : setupMutation.data.outcome === "preview" ? "Zero-write preview validated; no secrets or repositories changed." : "Configuration write not verified. Do not repeat the save; check delegated connection first."}</p>}
      {completeMutation.data && <p role="status">{completeMutation.data.login} connected to {completeMutation.data.repository}. Expires {completeMutation.data.expiresAt}. Audit {completeMutation.data.auditRecorded ? "recorded" : "not acknowledged; do not repeat authorization"}.</p>}
      {statusMutation.data && <p role="status">Path C: {statusMutation.data.state.replaceAll("_", " ")} · App {statusMutation.data.configState === "invalid" ? "configuration invalid" : statusMutation.data.configured ? "configured" : "not configured"}. Repository writes disabled.</p>}
      {(setupMutation.error || beginMutation.error || completeMutation.error || statusMutation.error) && <p role="alert" className="text-sm text-destructive">{String((setupMutation.error || beginMutation.error || completeMutation.error || statusMutation.error)?.message)}</p>}
    </div>}
    {path === "B" && <p className="text-sm text-muted-foreground">Path B uses the separately linked workspace GitHub connector. Inspect below to verify its current access. A linked connector does not establish GitHub identity binding or exact-HEAD reconciliation. No direct-token fallback.</p>}
    {path === "A" && <div className="space-y-3">
    <p className="text-sm text-muted-foreground">Owner/admin platform connection to {ATLAS_GITHUB_REPOSITORY}, with active-organisation stewardship required. Tokens stay in Google Secret Manager. This does not use the workspace GitHub connector.</p>
    <p className="text-sm text-muted-foreground">Create a fine-grained GitHub token for this repository with read access to Contents and Actions. Metadata is included by GitHub. Repository approval may be required. Google sign-in alone does not grant API access.</p>
    <form className="space-y-3" autoComplete="off" onSubmit={(event) => { event.preventDefault(); saveMutation.mutate(true); }}>
      <label className="block text-sm">GitHub personal access token
        <Input type="password" autoComplete="new-password" spellCheck={false} value={token} disabled={busy}
          onChange={(event) => { setToken(event.target.value); setPreviewed(false); setConfirmed(false); saveMutation.reset(); }} />
      </label>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="outline" disabled={!token || busy}>Preview credential save</Button>
        <Button type="button" disabled={!previewed || !confirmed || busy} onClick={() => saveMutation.mutate(false)}>Save GitHub token</Button>
      </div>
      {previewed && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={confirmed} disabled={busy} onChange={(event) => setConfirmed(event.target.checked)} />I confirm saving this token to Atlas Secret Manager.</label>}
    </form>
    {saveMutation.isPending && <p role="status">Checking credential setup…</p>}
    {saveMutation.data && <p role="status" className="text-sm">{saveMutation.data.saved ? `Token saved. ${saveMutation.data.auditRecorded ? "Save recorded in the event spine." : "Audit acknowledgement unavailable; do not repeat the save."} Run a read-only probe to verify GitHub access.` : "Preview validated. Saving will add a version at atlas-github-api-token; no repository will change."}</p>}
    {saveMutation.error && <p role="alert" className="text-sm text-destructive">{saveMutation.error instanceof Error ? saveMutation.error.message : "Credential setup refused."}</p>}
    </div>}
    <label className="block text-sm">GitHub revision or branch<Input value={revision} disabled={busy} onChange={(event) => { setRevision(event.target.value); probeMutation.reset(); }} /></label>
    <div className="flex flex-wrap gap-2">
      {(["repository", "commit", "tree", "workflows"] as const).map((operation) => <Button type="button" key={operation} variant="outline" size="sm" disabled={busy || !revision} onClick={() => probeMutation.mutate(operation)}>Inspect {operation}</Button>)}
    </div>
    {probeMutation.isPending && <p role="status">Reading GitHub; no repository writes…</p>}
    {probeMutation.error && <p role="alert" className="text-sm text-destructive">{probeMutation.error instanceof Error ? probeMutation.error.message : "GitHub inspection refused."}</p>}
    {probeMutation.data && <dl className="text-sm space-y-1" aria-label="GitHub observation receipt">
      <div><dt className="inline font-medium">Path: </dt><dd className="inline">{path}</dd></div>
      <div><dt className="inline font-medium">State: </dt><dd className="inline">{probeMutation.data.state.replaceAll("_", " ")} · HTTP {probeMutation.data.httpStatus ?? "not called"}</dd></div>
      <div><dt className="inline font-medium">Observed: </dt><dd className="inline">{probeMutation.data.observedAt}</dd></div>
      <div className="break-all"><dt className="inline font-medium">Commit: </dt><dd className="inline">{probeMutation.data.revision ?? "not assessed"}</dd></div>
      <div className="break-all"><dt className="inline font-medium">Tree: </dt><dd className="inline">{probeMutation.data.treeRevision ?? "not assessed"}</dd></div>
      <div><dt className="inline font-medium">Count: </dt><dd className="inline">{probeMutation.data.count ?? "not assessed"}{probeMutation.data.truncated === true ? " · truncated, not a complete comparison" : ""}</dd></div>
    </dl>}
    <Button type="button" disabled>GitHub writes unavailable</Button>
    <p className="text-xs text-muted-foreground">No sync, merge, dispatch or publication. Iris execution remains disabled, even after approval. Observations do not establish exact-HEAD reconciliation.</p>
  </section>;
});
