import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { HtcCard, SectionHeader } from "@/components/htc";
import { Button } from "@/components/ui/button";
import {
  listEngineeringBacklog,
  inspectEngineeringBacklogPR,
} from "@/modules/software/engineering-pr.functions";
import {
  ENGINEERING_MAX_PAGE,
  ENGINEERING_PAGE_SIZE,
  type EngineeringPR,
} from "@/modules/software/engineering-pr";

export function EngineeringWorkdesk() {
  const list = useServerFn(listEngineeringBacklog),
    inspect = useServerFn(inspectEngineeringBacklogPR);
  const backlog = useMutation({ mutationFn: (page: number) => list({ data: { page } }) });
  const detail = useMutation({
    mutationFn: (row: EngineeringPR) =>
      inspect({ data: { repository: row.repository, number: row.number } }),
  });
  const load = (page: number) => {
    detail.reset();
    backlog.mutate(page);
  };
  const data = backlog.isSuccess ? backlog.data : null;
  const selected = detail.isSuccess ? detail.data : null;
  return (
    <HtcCard variant="glass" className="p-4 space-y-4" data-testid="engineering-workdesk">
      <SectionHeader eyebrow="GitHub · Engineering" title="Engineering workdesk" />
      <p className="text-xs text-muted-foreground">
        Open pull requests across repositories owned by the declared GitHub account, as visible to
        the explicitly selected Lovable connector. On-demand, read-only; no background polling or
        GitHub writes.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" disabled={backlog.isPending || detail.isPending} onClick={() => load(1)}>
          {backlog.isPending ? "Reading…" : "Refresh open PRs"}
        </Button>
        <a href="/more/software/github" className="text-xs underline text-primary">
          GitHub connection inspector
        </a>
      </div>
      {backlog.isError && (
        <p role="alert" className="text-sm text-destructive">
          Backlog unavailable. Verify the GitHub connection and owner access; no empty backlog is
          inferred.
        </p>
      )}
      {data && (
        <>
          <p className="text-xs text-muted-foreground">
            Provider reports {data.total} matching PRs · observed {data.observedAt} · search page{" "}
            {data.page}
          </p>
          {(data.incomplete || data.total > ENGINEERING_PAGE_SIZE * ENGINEERING_MAX_PAGE) && (
            <p role="alert" className="text-xs text-amber-400">
              Search coverage is incomplete or exceeds the provider's 1,000-result limit.
            </p>
          )}
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={data.page === 1 || detail.isPending}
              onClick={() => load(data.page - 1)}
            >
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={
                data.page >= ENGINEERING_MAX_PAGE ||
                data.page * ENGINEERING_PAGE_SIZE >= data.total ||
                detail.isPending
              }
              onClick={() => load(data.page + 1)}
            >
              Next
            </Button>
          </div>
          {data.items.length === 0 && (
            <p className="text-xs">No matching PRs returned on this page.</p>
          )}
          <ul className="divide-y divide-border/60">
            {data.items.map((row) => (
              <li key={row.repository + "#" + row.number} className="py-3 space-y-2">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <a
                      href={row.url}
                      rel="noopener noreferrer"
                      target="_blank"
                      className="text-sm font-medium underline break-words"
                    >
                      {row.title}
                    </a>
                    <p className="text-xs text-muted-foreground break-all">
                      {row.repository} #{row.number} ·{" "}
                      {row.draft === true
                        ? "draft"
                        : row.draft === false
                          ? "not a draft"
                          : "draft unobserved"}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={detail.isPending}
                    onClick={() => detail.mutate(row)}
                  >
                    Next actions
                  </Button>
                </div>
                {selected?.repository === row.repository && selected.number === row.number && (
                  <div className="rounded-lg border border-border/60 p-3 space-y-2">
                    <p className="text-xs font-mono break-all">
                      Head {selected.evidence.head} · check runs {selected.evidence.checks} ·
                      mergeable {String(selected.evidence.mergeable ?? "unobserved")}
                    </p>
                    <ol className="list-decimal pl-5 text-sm space-y-1">
                      {selected.recommendations.map((action) => (
                        <li key={action}>{action}</li>
                      ))}
                    </ol>
                    <p className="text-xs text-muted-foreground">
                      Observed {selected.observedAt}. Review threads, required-check policy and
                      legacy statuses are not verified here. No execution authority.
                    </p>
                  </div>
                )}
              </li>
            ))}
          </ul>
          {detail.isError && (
            <p role="alert" className="text-sm text-destructive">
              PR details unavailable; no readiness inferred.
            </p>
          )}
        </>
      )}
    </HtcCard>
  );
}
