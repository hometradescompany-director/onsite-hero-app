// Software Hub — GitHub installation inspector (read-only).
//
// This lens observes. It never installs, uninstalls, grants, revokes, pushes,
// or changes repository selection. Every call it makes is a GET.
import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Building2,
  CircleSlash,
  Copy,
  Download,
  Eye,
  GitBranch,
  Link2 as LinkIcon,
  Loader2,
  Lock,
  RefreshCw,
  ShieldCheck,
  ShieldAlert,
  UserRound,
} from "lucide-react";
import { HtcCard, SectionHeader } from "@/components/htc";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/software/primitives";
import {
  inspectGithubInstallation,
  type GithubInstallationReport,
} from "@/modules/software/github-inspect.functions";
import {
  createGithubReportShare,
  type MintShareResult,
} from "@/modules/software/github-share.functions";
import { buildExportPayload, redactGithubReport } from "@/modules/software/github-redact";
import { renderGithubReportHtml } from "@/modules/software/github-report-html";
import {
  runGithubDiagnostics,
  type CheckFinding,
  type CheckSeverity,
  type DiagnosticsSummary,
} from "@/modules/software/github-diagnostics";
import { GithubWatchPanel } from "@/components/software/GithubWatchPanel";
import { HtmlReportPreviewDialog } from "@/components/software/HtmlReportPreviewDialog";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/more/software/github")({
  head: () => ({
    meta: [
      { title: "GitHub Installation Inspector — Atlas" },
      {
        name: "description",
        content:
          "Read-only view of GitHub app authentication, visible organisations and repository access selection. Observes without changing anything.",
      },
      { property: "og:title", content: "GitHub Installation Inspector — Atlas" },
      {
        property: "og:description",
        content: "App auth, visible organisations, and repository access selection — observed, never mutated.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: GithubInspectorPage,
});

const STATUS_TONE: Record<GithubInstallationReport["status"], string> = {
  ok: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
  "not-linked": "border-amber-500/30 bg-amber-500/10 text-amber-300",
  unauthorised: "border-red-500/30 bg-red-500/10 text-red-300",
  error: "border-red-500/30 bg-red-500/10 text-red-300",
};

const STATUS_LABEL: Record<GithubInstallationReport["status"], string> = {
  ok: "Observed",
  "not-linked": "No interface — connection not linked",
  unauthorised: "Refused by GitHub",
  error: "Probe failed",
};

function reportFilename(
  data: GithubInstallationReport,
  redact: boolean,
  format: "json" | "html",
): string {
  const stamp = data.observedAt.replace(/[:.]/g, "-").replace(/Z$/, "");
  const safeFocus = data.focusAccount.replace(/[^a-z0-9_-]/gi, "-");
  return `github-installation-${safeFocus}${redact ? "-redacted" : "-full"}-${stamp}.${format}`;
}

function downloadReport(
  data: GithubInstallationReport,
  redact: boolean,
  format: "json" | "html" = "json",
): { ok: true; filename: string } | { ok: false; reason: string } {
  if (typeof document === "undefined" || typeof URL === "undefined") {
    return { ok: false, reason: "Download is only available in the browser." };
  }
  const filename = reportFilename(data, redact, format);
  const diagnostics = runGithubDiagnostics(data);
  const body =
    format === "html"
      ? renderGithubReportHtml(data, redact, diagnostics)
      : JSON.stringify({ ...buildExportPayload(data, redact), checks: diagnostics }, null, 2);
  const url = URL.createObjectURL(
    new Blob([body], { type: format === "html" ? "text/html;charset=utf-8" : "application/json" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  return { ok: true, filename };
}


const SEVERITY_STYLE: Record<CheckSeverity, string> = {
  blocking: "border-red-500/30 bg-red-500/10 text-red-300",
  attention: "border-amber-500/30 bg-amber-500/10 text-amber-300",
  advisory: "border-sky-500/30 bg-sky-500/10 text-sky-300",
  clear: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
};

const SEVERITY_LABEL: Record<CheckSeverity, string> = {
  blocking: "Blocking",
  attention: "Needs attention",
  advisory: "Advisory",
  clear: "Nothing raised",
};

function FindingRow({ finding }: { finding: CheckFinding }) {
  return (
    <div className="rounded-xl border border-border/40 bg-background/30 p-3 space-y-2">
      <div className="flex items-start gap-2">
        <span
          className={cn(
            "shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide",
            SEVERITY_STYLE[finding.severity],
          )}
        >
          {SEVERITY_LABEL[finding.severity]}
        </span>
        <span className="text-[12px] font-medium leading-snug">{finding.title}</span>
      </div>
      <dl className="space-y-1 text-[11px] leading-relaxed">
        <div>
          <dt className="inline text-muted-foreground">Observed — </dt>
          <dd className="inline">{finding.observed}</dd>
        </div>
        <div>
          <dt className="inline text-muted-foreground">Likely means — </dt>
          <dd className="inline">{finding.inference}</dd>
        </div>
        {finding.limit && (
          <div>
            <dt className="inline text-muted-foreground">Cannot know — </dt>
            <dd className="inline text-muted-foreground">{finding.limit}</dd>
          </div>
        )}
        {finding.remedy && (
          <div>
            <dt className="inline text-muted-foreground">Next step — </dt>
            <dd className="inline">{finding.remedy}</dd>
          </div>
        )}
      </dl>
    </div>
  );
}

function DiagnosticsPanel({ summary }: { summary: DiagnosticsSummary }) {
  return (
    <HtcCard variant="glass" className="p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {summary.headline === "clear" ? (
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
          ) : (
            <ShieldAlert className="h-4 w-4 text-amber-400" />
          )}
          <SectionHeader title="Configuration checks" />
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {(["blocking", "attention", "advisory"] as CheckSeverity[])
            .filter((s) => summary.counts[s] > 0)
            .map((s) => (
              <span
                key={s}
                className={cn(
                  "rounded-full border px-2 py-0.5 text-[10px] font-medium",
                  SEVERITY_STYLE[s],
                )}
              >
                {summary.counts[s]} {SEVERITY_LABEL[s].toLowerCase()}
              </span>
            ))}
          {summary.findings.length === 0 && (
            <span
              className={cn(
                "rounded-full border px-2 py-0.5 text-[10px] font-medium",
                SEVERITY_STYLE.clear,
              )}
            >
              Nothing raised
            </span>
          )}
        </div>
      </div>
      <p className="text-[11px] leading-relaxed text-muted-foreground">{summary.statement}</p>
      {summary.findings.length > 0 && (
        <div className="space-y-2">
          {summary.findings.map((f) => (
            <FindingRow key={f.id} finding={f} />
          ))}
        </div>
      )}
    </HtcCard>
  );
}

function Absent({ children }: { children: string }) {
  return (
    <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
      <CircleSlash className="h-3 w-3" />
      {children}
    </span>
  );
}

function GithubInspectorPage() {
  const [focusAccount] = useState("hometradescompany-director");
  const inspect = useServerFn(inspectGithubInstallation);
  const mintShare = useServerFn(createGithubReportShare);
  const [share, setShare] = useState<{ url: string; expiresAt: string } | null>(null);
  // Redaction is on by default: exports leave this machine, the screen does not.
  const [redact, setRedact] = useState(true);
  const [previewOpen, setPreviewOpen] = useState(false);

  const { data, isFetching, refetch, error } = useQuery<GithubInstallationReport>({
    queryKey: ["github-installation-inspect", focusAccount],
    queryFn: () => inspect({ data: { focusAccount } }) as Promise<GithubInstallationReport>,
    staleTime: 60_000,
  });

  const shareMutation = useMutation({
    mutationFn: async (report: GithubInstallationReport) =>
      (await mintShare({
        data: { report, focusAccount: report.focusAccount },
      })) as MintShareResult,
    onSuccess: (result) => {
      const url = `${window.location.origin}${result.path}`;
      setShare({ url, expiresAt: result.expiresAt });
      void navigator.clipboard?.writeText(url).catch(() => undefined);
      toast.success("One-time link created and copied", {
        description: "It serves the saved snapshot once, then stops working.",
      });
    },
    onError: (e) => toast.error("Could not create link", { description: (e as Error).message }),
  });

  const diagnostics = useMemo(() => (data ? runGithubDiagnostics(data) : null), [data]);

  const previewHtml = useMemo(
    () => (previewOpen && data ? renderGithubReportHtml(data, redact) : ""),
    [previewOpen, data, redact],
  );


  return (
    <div className="space-y-6 pb-6">
      <HtcCard variant="glass" className="p-4"><a href="/more/software/delivery" className="text-sm font-medium text-primary underline">Engineering workdesk · live PR backlog and next actions</a></HtcCard>
      {diagnostics && <DiagnosticsPanel summary={diagnostics} />}

      <GithubWatchPanel focusAccount={focusAccount} />

      <HtcCard variant="glass" className="p-4">
        <div className="flex items-start gap-2">
          <Eye className="h-4 w-4 mt-0.5 text-primary shrink-0" />
          <div className="space-y-1">
            <p className="text-[12px] leading-relaxed text-muted-foreground">
              Read-only by construction. This lens issues GET requests only — it does not install or
              uninstall an app, grant or revoke access, change repository selection, push code, or
              alter connector state. Where GitHub returns nothing, the absence is reported as an
              absence rather than filled in.
            </p>
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <Chip>Focus account</Chip>
              <span className="font-mono text-[11px]">{focusAccount}</span>
            </div>
          </div>
        </div>
      </HtcCard>

      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="outline" disabled={isFetching} onClick={() => void refetch()}>
          {isFetching ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <RefreshCw className="h-3.5 w-3.5" />
          )}
          Re-observe
        </Button>
        {data &&
          (["json", "html"] as const).map((format) => (
            <Button
              key={format}
              size="sm"
              variant="outline"
              disabled={isFetching}
              onClick={() => {
                const result = downloadReport(data, redact, format);
                if (!result.ok) {
                  toast.error("Download unavailable", { description: result.reason });
                  return;
                }
                toast.success(
                  `${redact ? "Redacted" : "Full"} ${format.toUpperCase()} report downloaded`,
                  { description: result.filename },
                );
              }}
            >
              <Download className="h-3.5 w-3.5" />
              {format === "json" ? "Download JSON" : "Download HTML"}
            </Button>
          ))}
        {data && (
          <Button
            size="sm"
            variant="outline"
            disabled={isFetching}
            onClick={() => setPreviewOpen(true)}
          >
            <Eye className="h-3.5 w-3.5" />
            Preview HTML
          </Button>
        )}
        {data && (
          <Button
            size="sm"
            variant="outline"
            disabled={shareMutation.isPending}
            onClick={() => shareMutation.mutate(redact ? redactGithubReport(data) : data)}
          >
            {shareMutation.isPending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <LinkIcon className="h-3.5 w-3.5" />
            )}
            One-time share link
          </Button>
        )}
        {data && (
          <span className="text-[11px] text-muted-foreground font-mono">
            observed {new Date(data.observedAt).toLocaleString()}
          </span>
        )}
      </div>

      {data && (
        <HtcCard variant="glass" className="p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Lock className="h-3.5 w-3.5 text-primary" />
                <Label htmlFor="redact-exports" className="text-[12px] font-medium">
                  Mask sensitive fields in exports
                </Label>
              </div>
              <p className="max-w-xl text-[11px] leading-relaxed text-muted-foreground">
                {redact
                  ? "Numeric ids, viewer name, org descriptions, repository names and provider response bodies are replaced with typed markers. Auth status, account type, repository selection, permission scopes and counts stay intact. Masked values are marked as withheld, never as absent."
                  : "Full fidelity. The export will contain numeric ids, repository names and verbatim provider response bodies — share it only with someone entitled to see them."}
              </p>
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <Chip>{redact ? "Redacted" : "Unredacted"}</Chip>
                <span className="text-[11px] text-muted-foreground">
                  applies to the download and the one-time link
                </span>
              </div>
            </div>
            <Switch id="redact-exports" checked={redact} onCheckedChange={setRedact} />
          </div>
        </HtcCard>
      )}

      {share && (
        <HtcCard variant="glass" className="p-4 space-y-2">
          <div className="flex items-center gap-2">
            <LinkIcon className="h-3.5 w-3.5 text-primary" />
            <span className="text-[12px] font-medium">One-time download link</span>
          </div>
          <p className="text-[11px] text-muted-foreground">
            Serves the snapshot observed at {data ? new Date(data.observedAt).toLocaleString() : "—"} without
            re-running the probe. Valid until {new Date(share.expiresAt).toLocaleString()} or first use,
            whichever comes first. Shown once — copy it now.
          </p>
          <div className="flex items-center gap-2">
            <code className="flex-1 break-all rounded-lg bg-background/50 px-2 py-1.5 font-mono text-[11px]">
              {share.url}
            </code>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                void navigator.clipboard?.writeText(share.url);
                toast.success("Link copied");
              }}
            >
              <Copy className="h-3.5 w-3.5" />
            </Button>
          </div>
        </HtcCard>
      )}


      {error && (
        <HtcCard className="p-4 border-red-500/30">
          <p className="text-xs text-red-400">{(error as Error).message}</p>
        </HtcCard>
      )}

      {data && (
        <div
          className={cn(
            "flex items-start gap-2 rounded-2xl border p-4",
            STATUS_TONE[data.status],
          )}
        >
          {data.status === "ok" ? (
            <ShieldCheck className="h-4 w-4 mt-0.5 shrink-0" />
          ) : (
            <ShieldAlert className="h-4 w-4 mt-0.5 shrink-0" />
          )}
          <div className="space-y-1 text-xs">
            <p className="font-semibold">{STATUS_LABEL[data.status]}</p>
            <p className="opacity-90 leading-relaxed">{data.statement}</p>
          </div>
        </div>
      )}

      {/* 1 — App authentication */}
      <div>
        <SectionHeader title="App authentication" eyebrow="Which identity this project's token resolves to" />
        <HtcCard className="p-4 mt-2">
          {data?.viewer ? (
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs">
              <span className="flex items-center gap-1.5">
                <UserRound className="h-3.5 w-3.5 text-primary" />
                <span className="font-mono">{data.viewer.login}</span>
              </span>
              <span className="text-muted-foreground">
                {data.viewer.name ?? <Absent>name not exposed</Absent>}
              </span>
              <Chip>{data.viewer.type}</Chip>
              <span className="font-mono text-muted-foreground">id {data.viewer.id}</span>
            </div>
          ) : (
            <Absent>
              {data?.status === "not-linked"
                ? "no linked connection — identity cannot be observed"
                : "identity not returned by GitHub"}
            </Absent>
          )}
        </HtcCard>
      </div>

      {/* 2 — Visible organisations */}
      <div>
        <SectionHeader
          title="Visible organisations"
          eyebrow="What this token can see — not necessarily what exists"
        />
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {data && data.organisations.length > 0 ? (
            data.organisations.map((o) => (
              <HtcCard key={o.id} className="p-3">
                <div className="flex items-center gap-2">
                  <Building2 className="h-3.5 w-3.5 text-primary shrink-0" />
                  <span className="font-mono text-xs">{o.login}</span>
                </div>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  {o.description ?? "no description declared"}
                </p>
              </HtcCard>
            ))
          ) : (
            <HtcCard className="p-3">
              <Absent>no organisations enumerable through this token</Absent>
            </HtcCard>
          )}
        </div>
      </div>

      {/* 3 — Installations and repository access selection */}
      <div>
        <SectionHeader
          title="Repository access selection"
          eyebrow="Per installation: all repositories, a selected subset, or unknown"
        />
        <div className="mt-2 space-y-2">
          {data && data.installations.length > 0 ? (
            data.installations.map((inst) => {
              const focused = inst.accountLogin.toLowerCase() === data.focusAccount.toLowerCase();
              return (
                <HtcCard
                  key={inst.id}
                  className={cn("p-4", focused && "border-primary/40 bg-primary/5")}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs">{inst.accountLogin}</span>
                    <Chip>{inst.accountType}</Chip>
                    <Chip>app: {inst.appSlug}</Chip>
                    <Chip
                      className={
                        inst.repositorySelection === "all"
                          ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                          : inst.repositorySelection === "selected"
                            ? "border-sky-500/30 bg-sky-500/10 text-sky-300"
                            : undefined
                      }
                    >
                      selection: {inst.repositorySelection}
                    </Chip>
                    {focused && <Chip className="border-primary/40 text-primary">focus</Chip>}
                  </div>

                  {inst.permissions.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {inst.permissions.map((p) => (
                        <Chip key={p.scope}>
                          {p.scope}: {p.level}
                        </Chip>
                      ))}
                    </div>
                  )}

                  <div className="mt-3">
                    <p className="text-[10px] uppercase tracking-wide text-muted-foreground">
                      Repositories granted
                    </p>
                    {inst.repositoriesEnumerable ? (
                      <ul className="mt-1.5 space-y-1">
                        {inst.repositories.map((r) => (
                          <li key={r.fullName} className="flex items-center gap-1.5 text-xs font-mono">
                            <GitBranch className="h-3 w-3 text-muted-foreground shrink-0" />
                            {r.fullName}
                            {r.private && <Lock className="h-3 w-3 text-muted-foreground" />}
                            {r.archived && <Chip>archived</Chip>}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <div className="mt-1.5">
                        <Absent>
                          installation present, zero repositories enumerable through this token
                        </Absent>
                      </div>
                    )}
                  </div>
                </HtcCard>
              );
            })
          ) : (
            <HtcCard className="p-4">
              <Absent>no installations enumerable — nothing observed, nothing inferred</Absent>
            </HtcCard>
          )}
        </div>
      </div>

      {/* 4 — Probe log */}
      <div>
        <SectionHeader title="Probe log" eyebrow="Every request attempted, with the provider's own response" />
        <HtcCard className="p-4 mt-2">
          {data && data.probes.length > 0 ? (
            <ul className="space-y-2">
              {data.probes.map((p, i) => (
                <li key={`${p.path}-${i}`} className="text-[11px]">
                  <div className="flex flex-wrap items-center gap-2">
                    <Chip
                      className={
                        p.ok
                          ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                          : "border-red-500/30 bg-red-500/10 text-red-300"
                      }
                    >
                      GET {p.status ?? "no response"}
                    </Chip>
                    <span className="font-mono break-all">{p.path}</span>
                  </div>
                  <p className="mt-0.5 text-muted-foreground">{p.purpose}</p>
                  {p.error && (
                    <pre className="mt-1 rounded-md border border-border bg-muted/40 p-2 font-mono whitespace-pre-wrap break-all">
                      {p.error}
                    </pre>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <Absent>no probes were issued</Absent>
          )}
        </HtcCard>
      </div>

      {data && (
        <HtmlReportPreviewDialog
          open={previewOpen}
          onClose={() => setPreviewOpen(false)}
          html={previewHtml}
          filename={reportFilename(data, redact, "html")}
          redacted={redact}
          onDownload={() => {
            const result = downloadReport(data, redact, "html");
            if (!result.ok) {
              toast.error("Download unavailable", { description: result.reason });
              return;
            }
            setPreviewOpen(false);
            toast.success(`${redact ? "Redacted" : "Full"} HTML report downloaded`, {
              description: result.filename,
            });
          }}
        />
      )}
    </div>
  );
}
