// Skill Diagnostics Console — shows which skill(s) fire for a request and
// which invariants / ownership questions they put on the table.
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/PageHeader";
import { HtcCard, SectionHeader } from "@/components/htc";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { CheckCircle2, ShieldAlert, HelpCircle, ExternalLink, Lightbulb, Play, History, RotateCcw, Trash2, Copy, Check, ChevronDown, ChevronRight, Eye, X, Download, ListTree, Braces, GitCompare } from "lucide-react";
import { loadSkills, diagnoseAll } from "@/modules/skill-diagnostics";
import { loadRuns, recordRun, clearRuns, MAX_RUNS, type DiagnosticsRun } from "@/modules/skill-diagnostics/run-history";
import { buildPayloadDiff } from "@/modules/skill-diagnostics/payload-diff";

const ARCHITECT_EXAMPLES = [
  "Add a new module for tracking warranty claims with its own table",
  "Create a table for supplier rebates and link it to jobs",
  "Split the invoice module into billing and payments sub-modules",
];

const README_SKILL_ANCHOR = "README.md#the-system-architect-skill";

export const Route = createFileRoute("/_app/more/skill-diagnostics")({
  component: SkillDiagnosticsConsole,
  head: () => ({
    meta: [
      { title: "Skill Diagnostics — Atlas Hub" },
      { name: "description", content: "See which Atlas skills fire for a request and which architectural invariants and ownership questions they flag." },
      { property: "og:title", content: "Skill Diagnostics — Atlas Hub" },
      { property: "og:description", content: "Inspect skill triggering: matched phrases, flagged invariants and the four ownership questions." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

const EXAMPLES = [
  "Add a new module for tracking warranty claims with its own table",
  "Change the button colour on the invoice list",
  "Build a scheduling feature that stores customer addresses again",
];

// Does this key/value subtree contain the query anywhere?
function subtreeMatches(value: unknown, key: string | undefined, q: string): boolean {
  if (!q) return true;
  if (key && key.toLowerCase().includes(q)) return true;
  if (value === null) return "null".includes(q);
  if (typeof value === "string") return value.toLowerCase().includes(q);
  if (typeof value === "number" || typeof value === "boolean") return String(value).toLowerCase().includes(q);
  if (Array.isArray(value)) return value.some((item) => subtreeMatches(item, undefined, q));
  if (typeof value === "object") {
    return Object.entries(value as Record<string, unknown>).some(([k, v]) => subtreeMatches(v, k, q));
  }
  return false;
}

// Highlights every occurrence of the query inside a rendered token.
function Highlight({ text, query }: { text: string; query: string }) {
  if (!query) return <>{text}</>;
  const lower = text.toLowerCase();
  const parts: React.ReactNode[] = [];
  let i = 0;
  let n = 0;
  while (i < text.length) {
    const idx = lower.indexOf(query, i);
    if (idx === -1) {
      parts.push(text.slice(i));
      break;
    }
    if (idx > i) parts.push(text.slice(i, idx));
    parts.push(
      <mark key={`m${n++}`} className="rounded-sm bg-amber-400/30 text-amber-200 px-0.5">
        {text.slice(idx, idx + query.length)}
      </mark>,
    );
    i = idx + query.length;
  }
  return <>{parts}</>;
}

// Lightweight collapsible JSON tree for on-page payload inspection.
function JsonTree({
  value,
  label,
  depth = 0,
  resetKey = 0,
  resetOpen,
  query = "",
}: {
  value: unknown;
  label?: string;
  depth?: number;
  resetKey?: number;
  resetOpen?: boolean;
  query?: string;
}) {
  const [open, setOpen] = useState(depth < 2);
  useEffect(() => {
    if (resetOpen !== undefined) setOpen(resetOpen);
  }, [resetKey, resetOpen]);
  const indent = "pl-4 border-l border-border/40";
  const expanded = query ? true : open;

  if (value === null) {
    return <span className="text-muted-foreground"><Highlight text="null" query={query} /></span>;
  }
  if (typeof value === "boolean") {
    return <span className="text-amber-400"><Highlight text={String(value)} query={query} /></span>;
  }
  if (typeof value === "number") {
    return <span className="text-emerald-400"><Highlight text={String(value)} query={query} /></span>;
  }
  if (typeof value === "string") {
    return <span className="text-sky-300"><Highlight text={JSON.stringify(value)} query={query} /></span>;
  }
  if (Array.isArray(value)) {
    if (value.length === 0) return <span className="text-muted-foreground">[]</span>;
    const items = value
      .map((item, i) => ({ item, i }))
      .filter(({ item }) => subtreeMatches(item, undefined, query));
    return (
      <div className="font-mono text-xs">
        <button
          onClick={() => setOpen((o) => !o)}
          className="inline-flex items-center gap-1 text-foreground/80 hover:text-foreground transition-colors"
          aria-expanded={expanded}
        >
          {expanded ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
          <span className="text-muted-foreground">{label ? `${label}: ` : ""}[{value.length}]</span>
        </button>
        {expanded && (
          <div className={indent}>
            {items.map(({ item, i }, n) => (
              <div key={i} className="py-0.5">
                <JsonTree value={item} depth={depth + 1} resetKey={resetKey} resetOpen={resetOpen} query={query} />
                {n < items.length - 1 && <span className="text-muted-foreground">,</span>}
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }
  if (typeof value === "object") {
    const allEntries = Object.entries(value);
    if (allEntries.length === 0) return <span className="text-muted-foreground">{"{}"}</span>;
    const entries = allEntries.filter(([k, v]) => subtreeMatches(v, k, query));
    return (
      <div className="font-mono text-xs">
        <button
          onClick={() => setOpen((o) => !o)}
          className="inline-flex items-center gap-1 text-foreground/80 hover:text-foreground transition-colors"
          aria-expanded={expanded}
        >
          {expanded ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
          <span className="text-muted-foreground">{label ? `${label}: ` : ""}{"{"}{allEntries.length}{"}"}</span>
        </button>
        {expanded && (
          <div className={indent}>
            {entries.map(([key, val], i) => (
              <div key={key} className="py-0.5">
                <span className="text-foreground/70"><Highlight text={JSON.stringify(key)} query={query} /></span>
                <span className="text-muted-foreground">: </span>
                <JsonTree value={val} depth={depth + 1} resetKey={resetKey} resetOpen={resetOpen} query={query} />
                {i < entries.length - 1 && <span className="text-muted-foreground">,</span>}
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }
  return <span><Highlight text={String(value)} query={query} /></span>;
}


function SkillDiagnosticsConsole() {
  const skills = useMemo(() => loadSkills(), []);
  const [request, setRequest] = useState(EXAMPLES[0]!);
  const [draftExamples, setDraftExamples] = useState<Record<number, string>>(() =>
    Object.fromEntries(ARCHITECT_EXAMPLES.map((ex, i) => [i, ex])),
  );
  const results = useMemo(() => diagnoseAll(skills, request), [skills, request]);
  const architectPreviews = useMemo(
    () =>
      ARCHITECT_EXAMPLES.map((example, index) => {
        const text = draftExamples[index] ?? example;
        const preview = diagnoseAll(skills, text);
        return { example, index, text, top: preview[0], firedCount: preview.filter((r) => r.fired).length };
      }),
    [skills, draftExamples],
  );
  const fired = results.filter((r) => r.fired);
  const silent = results.filter((r) => !r.fired);
  const resultsRef = useRef<HTMLElement>(null);
  const [runs, setRuns] = useState<DiagnosticsRun[]>([]);

  // localStorage is browser-only — hydrate history after mount.
  useEffect(() => setRuns(loadRuns()), []);

  const focusResults = () =>
    requestAnimationFrame(() => resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));

  // Load the edited example into the main inspector, save it to history, and scroll to its report.
  const runExample = (text: string) => {
    setRequest(text);
    const preview = diagnoseAll(skills, text);
    const top = preview.find((r) => r.fired) ?? null;
    setRuns((prev) =>
      recordRun(prev, {
        text,
        topSkill: top?.skill.name ?? null,
        score: top?.score ?? 0,
        invariants: top?.flaggedInvariants.length ?? 0,
        questions: top?.flaggedOwnershipQuestions.length ?? 0,
      }),
    );
    focusResults();
  };

  const reopenRun = (run: DiagnosticsRun) => {
    setRequest(run.text);
    focusResults();
  };

  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [previewPayload, setPreviewPayload] = useState<unknown | null>(null);
  const [previewCopied, setPreviewCopied] = useState(false);
  const [treeReset, setTreeReset] = useState<{ key: number; open: boolean }>({ key: 0, open: true });
  const [previewQuery, setPreviewQuery] = useState("");
  const [previewMode, setPreviewMode] = useState<"tree" | "raw">("tree");
  const normalizedQuery = previewQuery.trim().toLowerCase();
  const previewHasMatches = normalizedQuery === "" || subtreeMatches(previewPayload, undefined, normalizedQuery);


  // Build the request + expected diagnostics payload used by copy and preview.
  const buildPayload = (text: string) => {
    const preview = diagnoseAll(skills, text);
    return {
      request: text,
      expected: {
        firedSkills: preview
          .filter((r) => r.fired)
          .map((r) => ({
            name: r.skill.name,
            score: r.score,
            matchedTriggers: r.hits.map((h) => ({ kind: h.kind, value: h.value, index: h.index })),
            flaggedInvariants: r.flaggedInvariants,
            flaggedOwnershipQuestions: r.flaggedOwnershipQuestions,
          })),
      },
    };
  };

  // Copy the request plus its expected diagnostics as JSON for use in external tests.
  const copyPayload = async (index: number, text: string) => {
    const payload = buildPayload(text);
    const json = JSON.stringify(payload, null, 2);
    try {
      await navigator.clipboard.writeText(json);
      toast.success("Payload copied to clipboard", {
        description: "The JSON request + expected diagnostics are ready to paste into your test.",
      });
    } catch {
      // Clipboard blocked (insecure context / permissions) — fall back to a temporary textarea.
      const el = document.createElement("textarea");
      el.value = json;
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      el.remove();
      toast.success("Payload copied to clipboard", {
        description: "Used fallback copy. The JSON payload is ready to paste into your test.",
      });
    }
    setCopiedIndex(index);
    window.setTimeout(() => setCopiedIndex((c) => (c === index ? null : c)), 1800);
  };

  // Copy the payload currently shown in the preview panel exactly as rendered.
  const copyPreviewPayload = async () => {
    if (previewPayload === null) return;
    const json = JSON.stringify(previewPayload, null, 2);
    try {
      await navigator.clipboard.writeText(json);
      toast.success("Preview payload copied", {
        description: "The JSON shown in the preview panel is on your clipboard.",
      });
    } catch {
      const el = document.createElement("textarea");
      el.value = json;
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      el.remove();
      toast.success("Preview payload copied", {
        description: "Used fallback copy. The preview JSON is ready to paste.",
      });
    }
    setPreviewCopied(true);
    window.setTimeout(() => setPreviewCopied(false), 1800);
  };

  // Download the payload currently shown in the preview panel as a .json file.
  const downloadPreviewPayload = () => {
    if (previewPayload === null) return;
    const json = JSON.stringify(previewPayload, null, 2);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const fileName = "skill-diagnostics-preview.json";
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast.success("Preview payload downloaded", {
      description: `${fileName} saved with the JSON shown in the preview panel.`,
    });
  };

  // Most recent history entry that differs from the request currently previewed.
  const previewRequest =
    previewPayload !== null && typeof previewPayload === "object" && "request" in (previewPayload as Record<string, unknown>)
      ? String((previewPayload as { request: unknown }).request)
      : null;
  const previousRun = runs.find((r) => r.text !== previewRequest) ?? null;

  // Download a unified diff between the previous run's payload and the current preview.
  const downloadPreviewDiff = () => {
    if (previewPayload === null || previousRun === null) return;
    const diff = buildPayloadDiff(buildPayload(previousRun.text), previewPayload, {
      previous: previousRun.text,
      current: previewRequest ?? "current preview",
    });
    if (diff.identical) {
      toast.info("No differences to download", {
        description: "The previous run's payload is identical to the current preview.",
      });
      return;
    }
    const blob = new Blob([diff.text], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const fileName = "skill-diagnostics-preview.diff";
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast.success("Diff downloaded", {
      description: `${fileName} saved — ${diff.added} added, ${diff.removed} removed lines vs the previous run.`,
    });
  };

  const showPayloadPreview = (text: string) => {
    setPreviewPayload(buildPayload(text));
  };

  // Download the request + expected diagnostics as a JSON file.
  const downloadPayload = (text: string) => {
    const payload = buildPayload(text);
    const json = JSON.stringify(payload, null, 2);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const safeName = text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "skill-diagnostics-payload";
    const a = document.createElement("a");
    a.href = url;
    a.download = `${safeName}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast.success("Payload downloaded", {
      description: `${safeName}.json saved with the request and expected diagnostics.`,
    });
  };

  return (
    <div className="space-y-6 pb-24">
      <PageHeader
        title="Skill Diagnostics"
        subtitle="Paste a request. See which skills fire, why they fired, and what they flag."
      />

      <a
        href={README_SKILL_ANCHOR}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1.5 text-xs text-sky-400 hover:text-sky-300 transition-colors"
      >
        <ExternalLink className="h-3.5 w-3.5" />
        Read how the System Architect skill auto-applies and how to invoke it manually
      </a>

      <HtcCard className="p-4 space-y-3">
        <label htmlFor="skill-request" className="text-sm font-medium text-muted-foreground">
          Request under inspection
        </label>
        <Textarea
          id="skill-request"
          value={request}
          onChange={(e) => setRequest(e.target.value)}
          rows={3}
          placeholder="e.g. add a new table for supplier rebates"
          className="font-mono text-sm"
        />
        <div className="flex flex-wrap gap-2">
          {EXAMPLES.map((ex) => (
            <Button key={ex} variant="outline" size="sm" onClick={() => setRequest(ex)} className="text-xs">
              {ex.length > 44 ? `${ex.slice(0, 44)}…` : ex}
            </Button>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">
          {skills.length} skill{skills.length === 1 ? "" : "s"} loaded · {fired.length} firing
        </p>
      </HtcCard>

      <HtcCard className="p-4 space-y-3 border-sky-500/30">
        <div className="flex items-center gap-2">
          <Lightbulb className="h-4 w-4 text-sky-400" />
          <h2 className="text-sm font-medium">Try a System Architect example</h2>
        </div>
        <p className="text-xs text-muted-foreground">
          These requests exercise the System Architect skill. Each shows the report it will produce before you submit it.
        </p>
        <ul className="space-y-2">
          {architectPreviews.map(({ index, text, top, firedCount }) => (
            <li key={index} className="rounded-lg border border-border/70 bg-muted/20 p-2.5 space-y-2">
              <label htmlFor={`architect-example-${index}`} className="text-[11px] text-muted-foreground">
                Edit this example before running it
              </label>
              <Textarea
                id={`architect-example-${index}`}
                value={text}
                onChange={(e) =>
                  setDraftExamples((prev) => ({ ...prev, [index]: e.target.value }))
                }
                rows={2}
                className="font-mono text-xs"
              />
              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                {top?.fired ? (
                  <>
                    <span className="rounded-full border border-emerald-500/30 bg-emerald-500/15 px-1.5 py-0.5 text-emerald-400">
                      {top.skill.name} · score {top.score}
                    </span>
                    <span className="rounded-full border border-amber-500/20 bg-amber-500/10 px-1.5 py-0.5 text-amber-300">
                      {top.flaggedInvariants.length} invariant{top.flaggedInvariants.length === 1 ? "" : "s"}
                    </span>
                    <span className="rounded-full border border-sky-500/20 bg-sky-500/10 px-1.5 py-0.5 text-sky-300">
                      {top.flaggedOwnershipQuestions.length} question{top.flaggedOwnershipQuestions.length === 1 ? "" : "s"}
                    </span>
                    <span className="text-muted-foreground">
                      {firedCount} skill{firedCount === 1 ? "" : "s"} firing
                    </span>
                  </>
                ) : (
                  <span className="text-muted-foreground">No skill fires — general reasoning only</span>
                )}
              </div>
              {top?.fired && (
                <div className="flex flex-wrap gap-1">
                  {top.hits.slice(0, 6).map((h, i) => (
                    <span
                      key={`${h.kind}-${h.value}-${i}`}
                      className={`rounded border px-1 py-0.5 text-[10px] font-mono ${
                        h.kind === "phrase"
                          ? "border-sky-500/30 bg-sky-500/15 text-sky-300"
                          : "border-border bg-muted text-muted-foreground"
                      }`}
                    >
                      {h.value}
                    </span>
                  ))}
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                <Button size="sm" onClick={() => runExample(text)} className="text-xs h-7 gap-1.5">
                  <Play className="h-3 w-3" />
                  Run this example
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="text-xs h-7 gap-1.5"
                  onClick={() => copyPayload(index, text)}
                >
                  {copiedIndex === index ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                  {copiedIndex === index ? "Copied" : "Copy payload"}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="text-xs h-7 gap-1.5"
                  onClick={() => showPayloadPreview(text)}
                >
                  <Eye className="h-3 w-3" />
                  Preview payload
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="text-xs h-7 gap-1.5"
                  onClick={() => downloadPayload(text)}
                >
                  <Download className="h-3 w-3" />
                  Download payload
                </Button>
              </div>

            </li>
          ))}
        </ul>
      </HtcCard>

      {previewPayload !== null && (
        <HtcCard className="p-0 overflow-hidden border-sky-500/30" variant="glass">
          <div className="flex items-center justify-between gap-3 px-4 py-3 bg-sky-500/10 border-b border-sky-500/20">
            <div className="flex items-center gap-2">
              <Eye className="h-4 w-4 text-sky-400" />
              <h2 className="text-sm font-medium">Payload preview</h2>
            </div>
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-xs gap-1"
                onClick={() => setTreeReset((r) => ({ key: r.key + 1, open: true }))}
                aria-label="Expand all"
              >
                <ChevronDown className="h-3.5 w-3.5" />
                Expand
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-xs gap-1"
                onClick={() => setTreeReset((r) => ({ key: r.key + 1, open: false }))}
                aria-label="Collapse all"
              >
                <ChevronRight className="h-3.5 w-3.5" />
                Collapse
              </Button>
              <div className="flex items-center rounded-md border border-border/60 overflow-hidden">
                <Button
                  variant={previewMode === "tree" ? "secondary" : "ghost"}
                  size="sm"
                  className="h-7 px-2 text-xs gap-1 rounded-none"
                  onClick={() => setPreviewMode("tree")}
                  aria-label="Tree view"
                >
                  <ListTree className="h-3.5 w-3.5" />
                  Tree
                </Button>
                <Button
                  variant={previewMode === "raw" ? "secondary" : "ghost"}
                  size="sm"
                  className="h-7 px-2 text-xs gap-1 rounded-none"
                  onClick={() => setPreviewMode("raw")}
                  aria-label="Raw JSON view"
                >
                  <Braces className="h-3.5 w-3.5" />
                  Raw
                </Button>
              </div>
              <Button
                variant="ghost"
                size="sm"
                className="h-7 w-7 p-0"
                onClick={copyPreviewPayload}
                aria-label="Copy preview payload"
              >
                {previewCopied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="h-7 w-7 p-0"
                onClick={downloadPreviewPayload}
                aria-label="Download preview payload"
              >
                <Download className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-xs gap-1"
                onClick={downloadPreviewDiff}
                disabled={previousRun === null}
                title={previousRun ? `Diff against previous run: ${previousRun.text}` : "No previous run to diff against"}
                aria-label="Download diff against previous run"
              >
                <GitCompare className="h-3.5 w-3.5" />
                Diff
              </Button>
              <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => setPreviewPayload(null)} aria-label="Close preview">
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>
          <div className="px-4 py-2 border-b border-sky-500/20 bg-muted/10">
            <div className="relative">
              <input
                type="search"
                value={previewQuery}
                onChange={(e) => setPreviewQuery(e.target.value)}
                placeholder="Filter keys and values…"
                aria-label="Filter payload preview"
                className="w-full h-8 rounded-md bg-background/60 border border-border/60 pl-3 pr-8 text-xs outline-none focus:border-sky-500/60"
              />
              {previewQuery && (
                <button
                  onClick={() => setPreviewQuery("")}
                  aria-label="Clear filter"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
          <div className="p-4 max-h-[60vh] overflow-auto bg-muted/20">
            {previewHasMatches ? (
              previewMode === "tree" ? (
                <JsonTree value={previewPayload} resetKey={treeReset.key} resetOpen={treeReset.open} query={normalizedQuery} />
              ) : (
                <pre className="font-mono text-xs whitespace-pre-wrap text-foreground/90">
                  {JSON.stringify(previewPayload, null, 2)
                    .split("\n")
                    .map((line, i) => (
                      <div key={i}>
                        <Highlight text={line} query={normalizedQuery} />
                      </div>
                    ))}
                </pre>
              )
            ) : (
              <p className="text-xs text-muted-foreground">No keys or values match “{previewQuery}”.</p>
            )}
          </div>
        </HtcCard>
      )}

      <HtcCard className="p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-muted-foreground" />
            <h2 className="text-sm font-medium">Recent runs</h2>
          </div>
          {runs.length > 0 && (
            <Button variant="ghost" size="sm" className="h-7 text-xs gap-1.5" onClick={() => setRuns(clearRuns())}>
              <Trash2 className="h-3 w-3" />
              Clear
            </Button>
          )}
        </div>
        {runs.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            No saved runs yet. Run an example above and your last {MAX_RUNS} will appear here.
          </p>
        ) : (
          <ul className="space-y-2">
            {runs.map((run) => (
              <li
                key={run.id}
                className="rounded-lg border border-border/70 bg-muted/20 p-2.5 flex items-start justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <p className="font-mono text-xs truncate">{run.text}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {run.topSkill
                      ? `${run.topSkill} · score ${run.score} · ${run.invariants} invariant${run.invariants === 1 ? "" : "s"} · ${run.questions} question${run.questions === 1 ? "" : "s"}`
                      : "No skill fired"}
                    {" · "}
                    {new Date(run.ranAt).toLocaleString()}
                  </p>
                </div>
                <Button size="sm" variant="outline" className="h-7 shrink-0 text-xs gap-1.5" onClick={() => reopenRun(run)}>
                  <RotateCcw className="h-3 w-3" />
                  Re-open
                </Button>
              </li>
            ))}
          </ul>
        )}
      </HtcCard>

      <section ref={resultsRef} className="space-y-3 scroll-mt-20">

        <SectionHeader eyebrow="Skills whose triggers matched this request" title="Fired" />
        {fired.length === 0 && (
          <HtcCard className="p-4 text-sm text-muted-foreground">
            No skill fires for this request — it will be handled with general reasoning only.
          </HtcCard>
        )}
        {fired.map((r) => (
          <HtcCard key={r.skill.name} className="p-4 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-semibold flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  {r.skill.name}
                </h3>
                <p className="text-xs text-muted-foreground mt-1">{r.skill.description}</p>
              </div>
              <span className="shrink-0 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2 py-0.5 text-xs text-emerald-400">
                score {r.score}
              </span>
            </div>

            <div className="space-y-1">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Why it fired</p>
              <div className="flex flex-wrap gap-1.5">
                {r.hits.map((h, i) => (
                  <span
                    key={`${h.kind}-${h.value}-${i}`}
                    className={`rounded border px-1.5 py-0.5 text-xs font-mono ${
                      h.kind === "phrase"
                        ? "border-sky-500/30 bg-sky-500/15 text-sky-300"
                        : "border-border bg-muted text-muted-foreground"
                    }`}
                    title={`${h.kind} match at offset ${h.index}`}
                  >
                    {h.value}
                  </span>
                ))}
              </div>
            </div>

            {r.flaggedInvariants.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-xs uppercase tracking-wide text-muted-foreground flex items-center gap-1.5">
                  <ShieldAlert className="h-3.5 w-3.5 text-amber-400" /> Invariants flagged
                </p>
                <ul className="space-y-1.5">
                  {r.flaggedInvariants.map((c) => (
                    <li key={c.text} className="rounded-md border border-amber-500/20 bg-amber-500/5 p-2 text-sm">
                      <span className="text-[10px] uppercase tracking-wide text-muted-foreground">{c.section}</span>
                      <p className="text-foreground/90">{c.text}</p>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {r.flaggedOwnershipQuestions.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-xs uppercase tracking-wide text-muted-foreground flex items-center gap-1.5">
                  <HelpCircle className="h-3.5 w-3.5 text-sky-400" /> Questions to answer first
                </p>
                <ul className="space-y-1">
                  {r.flaggedOwnershipQuestions.map((c) => (
                    <li key={c.text} className="rounded-md border border-sky-500/20 bg-sky-500/5 p-2 text-sm text-foreground/90">
                      {c.text}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </HtcCard>
        ))}
      </section>

      {silent.length > 0 && (
        <section className="space-y-3">
          <SectionHeader eyebrow="Loaded but not triggered by this request" title="Silent" />
          <HtcCard className="p-4 space-y-2">
            {silent.map((r) => (
              <div key={r.skill.name} className="text-sm">
                <span className="font-medium text-muted-foreground">{r.skill.name}</span>
                <span className="text-xs text-muted-foreground/70"> · no trigger match</span>
              </div>
            ))}
          </HtcCard>
        </section>
      )}
    </div>
  );
}
