import { forwardRef, useState, type HTMLAttributes } from "react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { probeAtlasGitHub, saveAtlasGitHubToken } from "@/lib/github-direct.functions";
import { ATLAS_GITHUB_REPOSITORY, type GitHubProbeInput } from "@/modules/software/github-direct";

export interface GitHubDirectCardProps extends HTMLAttributes<HTMLDivElement> {}

/** Atlas-only owner setup; not part of the portable library or its public barrel. */
export const GitHubDirectCard = forwardRef<HTMLDivElement, GitHubDirectCardProps>(function GitHubDirectCard({ className, ...props }, ref) {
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
  const probeMutation = useMutation({ mutationFn: (operation: GitHubProbeInput["operation"]) => probe({ data: { operation, ref: revision } }) });
  const busy = saveMutation.isPending || probeMutation.isPending;
  return <section ref={ref} className={cn("m-4 rounded-xl border border-border bg-card p-4 space-y-3", className)} aria-label="Direct GitHub connection" {...props}>
    <h2 className="font-semibold">Atlas direct GitHub connection</h2>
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
    <label className="block text-sm">GitHub revision or branch<Input value={revision} disabled={busy} onChange={(event) => { setRevision(event.target.value); probeMutation.reset(); }} /></label>
    <div className="flex flex-wrap gap-2">
      {(["repository", "commit", "tree", "workflows"] as const).map((operation) => <Button type="button" key={operation} variant="outline" size="sm" disabled={busy || !revision} onClick={() => probeMutation.mutate(operation)}>Inspect {operation}</Button>)}
    </div>
    {probeMutation.isPending && <p role="status">Reading GitHub; no repository writes…</p>}
    {probeMutation.error && <p role="alert" className="text-sm text-destructive">{probeMutation.error instanceof Error ? probeMutation.error.message : "GitHub inspection refused."}</p>}
    {probeMutation.data && <dl className="text-sm space-y-1" aria-label="GitHub observation receipt">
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