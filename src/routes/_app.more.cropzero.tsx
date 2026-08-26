// CropZero Console — a working demonstration of the Semantic Reframing Protocol.
//
// This route is a CONSUMER of the CropZero package. Every import below comes
// from `@/cropzero`; the console holds no planning, integrity or geometry logic
// of its own. Delete this file and CropZero still works.
import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useMemo, useRef, useState } from "react";
import { PageHeader } from "@/components/PageHeader";
import { HtcCard, MetricCard, SectionHeader } from "@/components/htc";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import {
  Crop, Upload, ShieldCheck, TriangleAlert, Download, Loader2, Ban, Ruler, Gauge,
} from "lucide-react";
import {
  cropZero,
  CanvasRenderer,
  decodeImageSource,
  buildPreservationMap,
  HeuristicGeometryDetector,
  GENERIC_FRAMES,
  runConformanceSuite,
  referenceConformanceTarget,
  CONFORMANCE_FIXTURES,
  runBenchmark,
  BENCHMARK_CASES,
  isCropZeroError,
  type ContentRegion,
  type IntegrityMode,
  type IntegrityStatus,
  type PreservationMap,
  type SourceDescriptor,
  type TransformPlan,
} from "@/cropzero";

export const Route = createFileRoute("/_app/more/cropzero")({
  component: CropZeroConsole,
  head: () => ({
    meta: [
      { title: "CropZero — Semantic Reframing Protocol" },
      {
        name: "description",
        content:
          "Reframe images across every aspect ratio without silently destroying meaning: preservation maps, an explainable integrity engine and portable derivative manifests.",
      },
      { property: "og:title", content: "CropZero — Semantic Reframing Protocol" },
      {
        property: "og:description",
        content: "When a rectangle and meaning conflict, meaning wins. Deterministic planning, explainable refusals, portable manifests.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

const STATUS_TONE: Record<IntegrityStatus, string> = {
  SAFE: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  SAFE_WITH_REFRAME: "bg-sky-500/15 text-sky-400 border-sky-500/30",
  PADDED: "bg-amber-500/15 text-amber-400 border-amber-500/30",
  NEEDS_REVIEW: "bg-orange-500/15 text-orange-400 border-orange-500/30",
  REJECTED: "bg-red-500/15 text-red-400 border-red-500/30",
};

const MODES: readonly IntegrityMode[] = ["STRICT", "BALANCED", "MANUAL"];

interface Derivative {
  readonly plan: TransformPlan;
  readonly label: string;
  readonly previewUrl: string | null;
  readonly refusal: string | null;
}

function pct(value: number): string {
  return `${(value * 100).toFixed(1)}%`;
}

function CropZeroConsole() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<IntegrityMode>("STRICT");
  const [useDetector, setUseDetector] = useState(true);
  const [busy, setBusy] = useState(false);
  const [source, setSource] = useState<SourceDescriptor | null>(null);
  const [map, setMap] = useState<PreservationMap | null>(null);
  const [derivatives, setDerivatives] = useState<readonly Derivative[]>([]);
  const [conformanceOpen, setConformanceOpen] = useState(false);

  const conformance = useMemo(
    () => CONFORMANCE_FIXTURES.map(({ id, fixture }) => ({ id, report: runConformanceSuite(referenceConformanceTarget, fixture) })),
    [],
  );
  const benchmark = useMemo(() => runBenchmark(BENCHMARK_CASES), []);
  const capabilities = useMemo(() => cropZero.capabilities(), []);

  const process = useCallback(
    async (file: File) => {
      setBusy(true);
      setDerivatives([]);
      try {
        const decoded = await decodeImageSource(file);
        const detections = useDetector ? [await new HeuristicGeometryDetector().detect({ descriptor: decoded.descriptor })] : [];
        const preservationMap = buildPreservationMap(decoded.descriptor, detections);
        setSource(decoded.descriptor);
        setMap(preservationMap);

        const preview = cropZero.planMany({
          source: decoded.descriptor,
          preservationMap,
          targets: GENERIC_FRAMES,
          policy: cropZero.policies[mode],
        });

        const renderer = new CanvasRenderer();
        const results: Derivative[] = [];
        for (const [index, plan] of preview.plans.entries()) {
          const label = GENERIC_FRAMES[index]!.label ?? GENERIC_FRAMES[index]!.targetId;
          if (plan.integrity.status === "REJECTED") {
            results.push({ plan, label, previewUrl: null, refusal: plan.integrity.reasons.join(" · ") || "no safe transform exists" });
            continue;
          }
          try {
            const rendered = await renderer.render({ descriptor: decoded.descriptor, image: decoded.image }, plan);
            results.push({ plan, label, previewUrl: URL.createObjectURL(rendered.data as Blob), refusal: null });
          } catch (error) {
            results.push({ plan, label, previewUrl: null, refusal: (error as Error).message });
          }
        }
        setDerivatives(results);
        const flagged = results.filter((r) => r.plan.integrity.status !== "SAFE" && r.plan.integrity.status !== "SAFE_WITH_REFRAME");
        toast.success(`${results.length} derivatives planned`, {
          description: flagged.length === 0 ? "Every frame preserved protected content." : `${flagged.length} need a human decision.`,
        });
      } catch (error) {
        toast.error(isCropZeroError(error) ? `${error.code}` : "Could not process image", { description: (error as Error).message });
      } finally {
        setBusy(false);
      }
    },
    [mode, useDetector],
  );

  const downloadManifests = useCallback(() => {
    if (!source || !map) return;
    const manifests = derivatives.map((d, index) =>
      cropZero.manifest({
        source,
        preservationMap: map,
        target: GENERIC_FRAMES[index]!,
        plan: d.plan,
        renderer: { rendererId: "cropzero-canvas", version: "0.1.0" },
        output: { ...d.plan.output, mimeType: source.mimeType },
        createdAt: new Date().toISOString(),
      }),
    );
    const blob = new Blob([JSON.stringify({ protocolVersion: cropZero.protocolVersion, manifests }, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `cropzero-manifests-${source.sourceId}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  }, [derivatives, map, source]);

  const protectedRegions = map?.regions.filter((r: ContentRegion) => r.preservation === "MUST_PRESERVE").length ?? 0;
  const flaggedCount = derivatives.filter((d) => d.plan.integrity.status !== "SAFE" && d.plan.integrity.status !== "SAFE_WITH_REFRAME").length;
  const cropzeroRow = benchmark.results.find((r) => r.system === "CROPZERO")!;
  const centreRow = benchmark.results.find((r) => r.system === "CENTER_CROP")!;
  const allConform = conformance.every((c) => c.report.passed);

  return (
    <div className="space-y-6 pb-24">
      <PageHeader
        title="CropZero"
        subtitle="Semantic Reframing Protocol — when a rectangle and meaning conflict, meaning wins."
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard icon={Ruler} label="Protocol" value={String(cropZero.protocolVersion)} hint={String(cropZero.plannerVersion)} />
        <MetricCard
          icon={ShieldCheck}
          label="Conformance"
          value={allConform ? "Passing" : "Failing"}
          hint={`${conformance.reduce((sum, c) => sum + c.report.passedCount, 0)} invariant checks`}
        />
        <MetricCard
          icon={Gauge}
          label="Protected clip rate"
          value={pct(cropzeroRow.protectedClipRate)}
          hint={`centre crop: ${pct(centreRow.protectedClipRate)}`}
        />
        <MetricCard
          icon={TriangleAlert}
          label="Needs a human"
          value={derivatives.length === 0 ? "—" : String(flaggedCount)}
          hint={derivatives.length === 0 ? "no image loaded" : `of ${derivatives.length} derivatives`}
        />
      </div>

      <HtcCard>
        <SectionHeader title="Reframe an image" />
        <p className="mb-3 px-1 text-xs text-muted-foreground">"Decoded and rendered entirely in this browser. Nothing is uploaded."</p>
        <div className="flex flex-wrap items-center gap-3">
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void process(file);
              event.target.value = "";
            }}
          />
          <Button onClick={() => fileRef.current?.click()} disabled={busy}>
            {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
            {busy ? "Planning" : "Choose image"}
          </Button>

          <div className="flex items-center gap-2">
            {MODES.map((option) => (
              <Button
                key={option}
                size="sm"
                variant={mode === option ? "default" : "outline"}
                onClick={() => setMode(option)}
                disabled={busy}
              >
                {option}
              </Button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <Switch id="detector" checked={useDetector} onCheckedChange={setUseDetector} disabled={busy} />
            <Label htmlFor="detector" className="text-sm text-muted-foreground">
              Reference detector
            </Label>
          </div>

          {derivatives.length > 0 && (
            <Button variant="outline" size="sm" onClick={downloadManifests}>
              <Download className="mr-2 h-4 w-4" /> Manifests
            </Button>
          )}
        </div>

        {source && (
          <p className="mt-3 text-xs text-muted-foreground">
            {source.width}×{source.height} {source.mimeType} · {map?.regions.length ?? 0} regions declared ({protectedRegions} MUST_PRESERVE) ·
            source id {source.sourceId}
          </p>
        )}
      </HtcCard>

      {derivatives.length > 0 && (
        <HtcCard>
          <SectionHeader title="Derivatives" />
          <p className="mb-3 px-1 text-xs text-muted-foreground">"Every derivative renders from the original source. A refusal is a legitimate outcome, not a failure."</p>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {derivatives.map((derivative) => (
              <div key={derivative.plan.planId} className="rounded-xl border border-border/60 bg-background/40 p-3">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-medium">{derivative.label}</span>
                  <Badge variant="outline" className={STATUS_TONE[derivative.plan.integrity.status]}>
                    {derivative.plan.integrity.status}
                  </Badge>
                </div>
                <div className="flex aspect-square items-center justify-center overflow-hidden rounded-lg bg-black/40">
                  {derivative.previewUrl ? (
                    <img
                      src={derivative.previewUrl}
                      alt={`${derivative.label} derivative preview`}
                      className="max-h-full max-w-full object-contain"
                      loading="lazy"
                    />
                  ) : (
                    <div className="flex flex-col items-center gap-2 p-4 text-center">
                      <Ban className="h-6 w-6 text-red-400" />
                      <span className="text-xs text-muted-foreground">{derivative.refusal}</span>
                    </div>
                  )}
                </div>
                <dl className="mt-3 space-y-1 text-xs text-muted-foreground">
                  <div className="flex justify-between">
                    <dt>Strategy</dt>
                    <dd className="font-mono">{derivative.plan.strategy}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt>Output</dt>
                    <dd className="font-mono">
                      {derivative.plan.output.width}×{derivative.plan.output.height}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt>Integrity</dt>
                    <dd className="font-mono">{derivative.plan.integrity.score.toFixed(3)}</dd>
                  </div>
                </dl>
                {derivative.plan.integrity.reasons.length > 0 && (
                  <ul className="mt-2 space-y-1 text-xs text-amber-400/90">
                    {derivative.plan.integrity.reasons.map((reason) => (
                      <li key={reason}>· {reason}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </HtcCard>
      )}

      <HtcCard>
        <SectionHeader title="Conformance and measurement" />
        <p className="mb-3 px-1 text-xs text-muted-foreground">"Invariants any implementation must satisfy, plus measured comparison against conventional baselines."</p>
        <div className="flex flex-wrap gap-2">
          {conformance.map((entry) => (
            <Badge
              key={entry.id}
              variant="outline"
              className={entry.report.passed ? STATUS_TONE.SAFE : STATUS_TONE.REJECTED}
            >
              {entry.id}: {entry.report.passedCount}/{entry.report.checks.length}
            </Badge>
          ))}
          <Button size="sm" variant="ghost" onClick={() => setConformanceOpen((open) => !open)}>
            {conformanceOpen ? "Hide checks" : "Show checks"}
          </Button>
        </div>

        {conformanceOpen && (
          <ul className="mt-3 space-y-1 text-xs">
            {conformance[0]!.report.checks.map((check) => (
              <li key={check.id} className="flex items-start gap-2">
                <span className={check.passed ? "text-emerald-400" : "text-red-400"}>{check.passed ? "✓" : "✗"}</span>
                <span className="text-muted-foreground">
                  <span className="font-mono">{check.id}</span> — {check.title}
                </span>
              </li>
            ))}
          </ul>
        )}

        <p className="mt-4 text-xs text-muted-foreground">{benchmark.protocolNote}</p>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="text-muted-foreground">
              <tr>
                <th className="py-1 pr-4">System</th>
                <th className="py-1 pr-4">MUST retention</th>
                <th className="py-1 pr-4">Protected clip rate</th>
                <th className="py-1 pr-4">Padding</th>
                <th className="py-1 pr-4">Needs review</th>
                <th className="py-1">Planner ms</th>
              </tr>
            </thead>
            <tbody className="font-mono">
              {benchmark.results.map((row) => (
                <tr key={row.system} className={row.system === "CROPZERO" ? "text-foreground" : "text-muted-foreground"}>
                  <td className="py-1 pr-4">{row.system}</td>
                  <td className="py-1 pr-4">{pct(row.mustPreserveRetention)}</td>
                  <td className="py-1 pr-4">{pct(row.protectedClipRate)}</td>
                  <td className="py-1 pr-4">{row.paddingPercentage.toFixed(1)}%</td>
                  <td className="py-1 pr-4">{pct(row.needsReviewRate)}</td>
                  <td className="py-1">{row.plannerLatencyMsAvg.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          Baselines report SAFE unconditionally because they never assess integrity — that difference is the point under test.
        </p>
      </HtcCard>

      <HtcCard>
        <SectionHeader title="Engine capabilities" />
        <p className="mb-3 px-1 text-xs text-muted-foreground">"Self-describing surface for integrators; no network, deterministic planning."</p>
        <div className="flex flex-wrap gap-2 text-xs">
          {capabilities.strategies.map((strategy) => (
            <Badge key={strategy} variant="outline" className="font-mono">
              <Crop className="mr-1 h-3 w-3" /> {strategy}
            </Badge>
          ))}
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          Deterministic planning: {String(capabilities.deterministicPlanning)} · requires network: {String(capabilities.requiresNetwork)} ·
          renderers: {capabilities.renderers.map((r) => r.rendererId).join(", ") || "none registered"}
        </p>
      </HtcCard>
    </div>
  );
}
