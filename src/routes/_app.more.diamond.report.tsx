// Diamond — pre-publication assessment report.
// Runs the passive self-assessment against a deployment origin, then renders a
// self-contained printable document (Print / Save as PDF, or download HTML).
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Download, FileText, Loader2, Play, Printer, ShieldCheck } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { HtcCard } from "@/components/htc";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { HtmlReportPreviewDialog } from "@/components/software/HtmlReportPreviewDialog";
import {
  assessAtlasPrePublication,
  buildDiamondReportHtml,
  reportFilename,
  type PrePublicationReport,
} from "@/modules/diamond";

export const Route = createFileRoute("/_app/more/diamond/report")({
  component: DiamondReport,
  head: () => ({
    meta: [
      { title: "Diamond pre-publication report · Printable assessment · Atlas" },
      {
        name: "description",
        content:
          "Run Atlas's passive pre-publication security assessment and export it as a printable summary or PDF: blockers, advisories, probe results and recorded refusals.",
      },
      { property: "og:title", content: "Diamond pre-publication report" },
      { property: "og:description", content: "Export a passive Atlas security assessment as a printable summary or PDF." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

function DiamondReport() {
  const assess = useServerFn(assessAtlasPrePublication);
  const [origin, setOrigin] = useState(typeof window === "undefined" ? "" : window.location.origin);
  const [report, setReport] = useState<PrePublicationReport | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  const run = useMutation({
    mutationFn: async (o: string) => (await assess({ data: { origin: o } })) as unknown as PrePublicationReport,
    onSuccess: (data) => {
      setReport(data);
      toast.success(
        data.readiness === "ready_to_publish"
          ? "Assessment complete — no exposure-grade finding stands."
          : `Assessment complete — ${data.blockers.length} blocker(s) recorded.`,
      );
    },
    onError: (e: unknown) => toast.error(e instanceof Error ? e.message : "Diamond refused that assessment"),
  });

  const html = useMemo(() => (report ? buildDiamondReportHtml(report) : ""), [report]);
  const filename = report ? reportFilename(report.origin, report.generatedAt) : "diamond-report.html";

  const download = () => {
    if (!html) return;
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Report downloaded.");
  };

  return (
    <div className="pb-28">
      <PageHeader title="Pre-publication report" subtitle="Passive assessment · printable summary" back="/more/diamond" />

      <div className="space-y-4 px-4 pt-4">
        <HtcCard variant="glass" className="space-y-2.5 p-4">
          <div className="flex items-center gap-1.5 text-primary">
            <FileText className="h-4 w-4" />
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.18em]">Deployment surface</h3>
          </div>
          <Input placeholder="https://origin-to-assess" value={origin} onChange={(e) => setOrigin(e.target.value)} />
          <Button
            size="sm"
            className="w-full rounded-lg"
            disabled={!origin || run.isPending}
            onClick={() => run.mutate(origin)}
          >
            {run.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
            Run passive assessment
          </Button>
          <p className="text-[11px] leading-snug text-muted-foreground">
            Passive tier only: single GET requests, no response bodies retained, no state altered. The emergency stop halts it
            like any other run.
          </p>
        </HtcCard>

        {report && (
          <>
            <HtcCard variant="glass" className="p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-primary">Verdict</p>
                  <h2 className="mt-1.5 text-lg font-semibold">
                    {report.readiness === "ready_to_publish" ? "Ready to publish" : "Publication blocked"}
                  </h2>
                  <p className="mt-1 text-[12px] leading-snug text-muted-foreground">{report.reason}</p>
                </div>
                <ShieldCheck
                  className={`h-6 w-6 shrink-0 ${report.readiness === "ready_to_publish" ? "text-primary" : "text-destructive"}`}
                />
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                {[
                  ["Probes", report.results.length],
                  ["Blockers", report.blockers.length],
                  ["Advisories", report.advisories.length],
                ].map(([k, v]) => (
                  <div key={String(k)} className="rounded-xl border border-border/60 bg-card/40 px-2 py-2">
                    <p className="text-base font-semibold">{String(v)}</p>
                    <p className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">{String(k)}</p>
                  </div>
                ))}
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                <Button size="sm" variant="outline" className="rounded-lg text-[11px]" onClick={() => setPreviewOpen(true)}>
                  <Printer className="h-4 w-4" /> Preview / Print to PDF
                </Button>
                <Button size="sm" variant="outline" className="rounded-lg text-[11px]" onClick={download}>
                  <Download className="h-4 w-4" /> Download report
                </Button>
              </div>
            </HtcCard>

            {(
              [
                { title: "Publication blockers", entries: report.blockers, empty: "No exposure-grade finding stands against this origin." },
                { title: "Advisories", entries: report.advisories, empty: "No advisories were raised." },
              ] as { title: string; entries: PrePublicationReport["blockers"]; empty: string }[]
            ).map((group) => (
              <section key={group.title} className="space-y-2">
                <h3 className="px-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                  {group.title}
                </h3>
                {group.entries.length === 0 && <p className="px-1 text-[12px] text-muted-foreground">{group.empty}</p>}
                {group.entries.map((e) => (
                  <HtcCard key={`${group.title}-${e.probeId}`} variant="glass" className="space-y-1 p-3">
                    <div className="flex items-start justify-between gap-2">
                      <p className="truncate text-[13px] font-medium">{e.probeId}</p>
                      <Badge variant="outline">{e.severity}</Badge>
                    </div>
                    <p className="text-[11px] leading-snug text-muted-foreground">{e.observation}</p>
                    <p className="text-[11px] leading-snug text-primary/90">Fix: {e.remediation}</p>
                  </HtcCard>
                ))}
              </section>
            ))}
          </>
        )}

        {run.error ? <p className="px-1 text-[12px] text-destructive">{(run.error as Error).message}</p> : null}
      </div>

      {report && (
        <HtmlReportPreviewDialog
          open={previewOpen}
          onClose={() => setPreviewOpen(false)}
          html={html}
          filename={filename}
          redacted={false}
          onDownload={download}
        />
      )}
    </div>
  );
}
