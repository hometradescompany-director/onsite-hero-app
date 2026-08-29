// GitHub redundancy — admin-gated, verification-only status surface.
//
// Projection only: Atlas owns the immutable custody facts, GitHub is a copy.
// This surface reads GitHub and records observations in Atlas. It has no
// repository-creation or push authority. Every absence is typed rather than
// rendered as an empty success.
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { PageHeader } from "@/components/PageHeader";
import { HtcCard } from "@/components/htc/HtcCard";
import { Button } from "@/components/ui/button";
import {
  getGithubMirrorStatus,
  verifyGithubRedundancy,
} from "@/modules/software/github-mirror/mirror.functions";

export const Route = createFileRoute("/_app/more/github-mirror")({
  component: GithubMirrorPage,
  head: () => ({
    meta: [
      { title: "GitHub redundancy — Atlas custody verification" },
      {
        name: "description",
        content:
          "Verify Atlas GitHub redundancy against the immutable custody commit: target owner and branch, last verification, and explicit typed blockers.",
      },
      { property: "og:title", content: "GitHub redundancy — Atlas custody verification" },
      {
        property: "og:description",
        content: "Read-only verification of Atlas GitHub redundancy against the immutable custody commit.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

function Absent({ label = "unknown" }: { label?: string }) {
  return <span className="italic text-muted-foreground/70">{label}</span>;
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1 border-b border-border/50 py-2 sm:flex-row sm:items-baseline sm:gap-4">
      <dt className="w-56 shrink-0 text-sm text-muted-foreground">{label}</dt>
      <dd className="break-all font-mono text-sm">{children}</dd>
    </div>
  );
}

const STATE_LABEL: Record<string, string> = {
  verified: "Verified against the custody commit",
  diverged: "Diverged from the custody commit",
  unknown: "Unknown — redundancy could not be observed",
};

function GithubMirrorPage() {
  const statusFn = useServerFn(getGithubMirrorStatus);
  const verifyFn = useServerFn(verifyGithubRedundancy);
  const queryClient = useQueryClient();

  const status = useQuery({
    queryKey: ["github-mirror-status"],
    queryFn: () => statusFn(),
  });

  const verify = useMutation({
    mutationFn: () => verifyFn(),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["github-mirror-status"] }),
  });

  const report: any = status.data;

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <PageHeader
        title="GitHub redundancy"
        subtitle="Read-only verification of an external copy against the immutable Atlas custody commit. No repository is created, pushed to, or published from this surface."
      />

      <HtcCard className="p-4">
        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={() => verify.mutate()} disabled={verify.isPending || status.isLoading}>
            {verify.isPending ? "Verifying…" : "Verify now"}
          </Button>
          <span className="text-sm text-muted-foreground">
            Reads the configured mirror and compares its head tree with the custody tree. GitHub is never modified.
          </span>
        </div>
        {verify.data ? (
          <p className="mt-3 text-sm text-muted-foreground">{(verify.data as any).statement}</p>
        ) : null}
        {verify.error ? (
          <p className="mt-3 text-sm text-destructive">{(verify.error as Error).message}</p>
        ) : null}
      </HtcCard>

      <HtcCard className="p-4">
        {status.isLoading ? (
          <p className="text-sm text-muted-foreground">Observing…</p>
        ) : status.error ? (
          <p className="text-sm text-destructive">{(status.error as Error).message}</p>
        ) : report ? (
          <>
            <p className="mb-4 text-sm">
              {STATE_LABEL[report.state] ?? report.state} — {report.statement}
            </p>
            <dl>
              <Row label="Last successful verification">
                {report.lastSuccessfulBackupAt ?? <Absent label="none recorded" />}
              </Row>
              <Row label="Target owner / repository">
                {report.target ? (
                  <>
                    {report.target.owner}/{report.target.repo}
                    {report.repositoryPrivate === false ? " (public — refuse)" : ""}
                  </>
                ) : (
                  <Absent label="not configured" />
                )}
              </Row>
              <Row label="Branch">{report.target?.branch ?? <Absent label="not configured" />}</Row>
              <Row label="Repository visible">
                {report.target ? (report.repositoryExists ? "yes" : "no") : <Absent label="not observed" />}
              </Row>
              <Row label="Repository private">
                {report.repositoryPrivate === null ? (
                  <Absent label="not observed" />
                ) : report.repositoryPrivate ? (
                  "yes"
                ) : (
                  "no — a public mirror is refused"
                )}
              </Row>
              <Row label="Custody source commit (immutable)">{report.custody.commit}</Row>
              <Row label="Custody tree (immutable)">{report.custody.tree}</Row>
              <Row label="Custody tracked files">{report.custody.fileCount}</Row>
              <Row label="Mirror head commit">{report.head?.commitSha ?? <Absent />}</Row>
              <Row label="Mirror head tree">{report.head?.treeSha ?? <Absent />}</Row>
              <Row label="Exact tree match">
                {report.treeMatch === null ? (
                  <Absent label="not comparable" />
                ) : report.treeMatch ? (
                  "match"
                ) : (
                  "mismatch"
                )}
              </Row>
              <Row label="Mirror head committed at">{report.head?.committedAt ?? <Absent />}</Row>
              <Row label="Source commit recorded in mirror">
                {report.head?.recordedSourceCommit ?? <Absent label="not recorded" />}
              </Row>
              <Row label="Read-only calls attempted">
                {report.apiAttempts?.length ? (
                  report.apiAttempts
                    .map((a: any) => `${a.method} ${a.category} → ${a.status ?? "no response"}`)
                    .join(" · ")
                ) : (
                  <Absent label="none — blocked before any request" />
                )}
              </Row>
              <Row label="Observed at">{report.observedAt}</Row>
            </dl>

            <div className="mt-4 rounded-md border border-border/60 bg-muted/30 p-3">
              <p className="text-sm font-medium">Historical custody artefact</p>
              <p className="mt-1 text-sm text-muted-foreground">
                {report.custody.custodyCopy.owner}/{report.custody.custodyCopy.repo} @{" "}
                <span className="font-mono text-xs">{report.custody.custodyCopy.rootCommit}</span> — the
                2026-08-29 preservation copy, recorded as provenance only. It is not the canonical
                operational target, and canonical ownership remains unresolved.
              </p>
            </div>
          </>
        ) : null}
      </HtcCard>

      {report?.blockers?.length ? (
        <HtcCard className="p-4">
          <h2 className="mb-2 text-lg font-semibold">Blockers</h2>
          <ul className="space-y-2">
            {report.blockers.map((b: any) => (
              <li key={b.code} className="text-sm">
                <span className="font-mono text-xs text-muted-foreground">{b.code}</span>
                <p>{b.statement}</p>
              </li>
            ))}
          </ul>
        </HtcCard>
      ) : null}
    </div>
  );
}
