// GitHub redundancy — admin-gated status surface.
//
// Projection only: Atlas owns the pinned commit facts, GitHub is redundancy.
// Nothing here is a truth store, and every absence is typed rather than
// rendered as an empty success.
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { PageHeader } from "@/components/PageHeader";
import { HtcCard } from "@/components/htc/HtcCard";
import { Button } from "@/components/ui/button";
import {
  getGithubMirrorStatus,
  runGithubMirrorSync,
} from "@/modules/software/github-mirror/mirror.functions";

export const Route = createFileRoute("/_app/more/github-mirror")({
  component: GithubMirrorPage,
  head: () => ({
    meta: [
      { title: "GitHub redundancy — Atlas mirror status" },
      {
        name: "description",
        content:
          "Last successful backup, mirror owner and branch, preserved source commit and explicit blockers for the Atlas private GitHub mirror.",
      },
      { property: "og:title", content: "GitHub redundancy — Atlas mirror status" },
      {
        property: "og:description",
        content: "Inspect Atlas GitHub redundancy against the pinned source commit, with typed blockers.",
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
  verified: "Verified against pinned commit",
  diverged: "Diverged from pinned commit",
  unknown: "Unknown — redundancy could not be observed",
};

function GithubMirrorPage() {
  const statusFn = useServerFn(getGithubMirrorStatus);
  const syncFn = useServerFn(runGithubMirrorSync);
  const queryClient = useQueryClient();

  const status = useQuery({
    queryKey: ["github-mirror-status"],
    queryFn: () => statusFn(),
  });

  const sync = useMutation({
    mutationFn: () => syncFn(),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["github-mirror-status"] }),
  });

  const report: any = status.data;

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <PageHeader
        title="GitHub redundancy"
        description="Private mirror of the pinned Atlas tree. Read-only verification; the only write is creating the private repository when it is missing."
      />

      <HtcCard className="p-4">
        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={() => sync.mutate()} disabled={sync.isPending || status.isLoading}>
            {sync.isPending ? "Syncing…" : "Sync now"}
          </Button>
          <span className="text-sm text-muted-foreground">
            Creates the private repository if missing, then verifies the mirror head against the pinned commit.
          </span>
        </div>
        {sync.data ? (
          <p className="mt-3 text-sm">{(sync.data as any).statement}</p>
        ) : null}
        {sync.error ? (
          <p className="mt-3 text-sm text-destructive">{(sync.error as Error).message}</p>
        ) : null}
      </HtcCard>

      <HtcCard className="p-4">
        <h2 className="mb-2 text-lg font-semibold">Status</h2>
        {status.isLoading ? (
          <p className="text-sm text-muted-foreground">Observing…</p>
        ) : status.error ? (
          <p className="text-sm text-destructive">{(status.error as Error).message}</p>
        ) : report ? (
          <>
            <p className="mb-4 text-sm">{STATE_LABEL[report.state] ?? report.state} — {report.statement}</p>
            <dl>
              <Row label="Last successful backup">
                {report.lastSuccessfulBackupAt ?? <Absent label="none recorded" />}
              </Row>
              <Row label="Target owner / repository">
                {report.target.owner}/{report.target.repo}
                {report.repositoryPrivate === false ? " (public — refuse)" : ""}
              </Row>
              <Row label="Branch">{report.target.branch}</Row>
              <Row label="Target configured explicitly">{report.target.configured ? "yes" : "no (default)"}</Row>
              <Row label="Preserved source commit">{report.pinned.commit}</Row>
              <Row label="Pinned tree">{report.pinned.tree}</Row>
              <Row label="Pinned file count">{report.pinned.fileCount}</Row>
              <Row label="Mirror head commit">{report.head?.commitSha ?? <Absent />}</Row>
              <Row label="Mirror head tree">{report.head?.treeSha ?? <Absent />}</Row>
              <Row label="Mirror head committed at">{report.head?.committedAt ?? <Absent />}</Row>
              <Row label="Source commit recorded in mirror">
                {report.head?.recordedSourceCommit ?? <Absent label="not recorded" />}
              </Row>
              <Row label="Observed at">{report.observedAt}</Row>
            </dl>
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
