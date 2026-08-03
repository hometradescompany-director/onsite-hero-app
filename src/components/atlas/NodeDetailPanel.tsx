// Atlas — Projection node details panel.
// Explains one generated node: core fields, the rules that generate its kind,
// and the links it maintains to domains, registries, systems and adjacent hubs.
import { useState, useMemo, useEffect } from "react";
import { Boxes, Database, CircuitBoard, HelpCircle, Sparkles, Atom, ArrowRight, Check, Copy, FileText, Hash, Link2, Download, X, ShieldCheck, AlertTriangle, ShieldAlert } from "lucide-react";

import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import type { ProjectionTree, ProjectionNodeKind } from "@/atlas/projection-tree";
import { describeNode, formatDerivationText, formatDerivationMarkdown, buildDerivationSnippet } from "@/atlas/projection-node-detail";
import type { NodeLink } from "@/atlas/projection-node-detail";
import { buildDerivationShareLink, downloadDerivation } from "@/atlas/derivation-share";
import type { DerivationFileFormat } from "@/atlas/derivation-share";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { validateNodeDerivation } from "@/atlas/derivation-schema";
import type { DerivationIssue } from "@/atlas/derivation-schema";
import { TraceGraphView } from "@/components/atlas/TraceGraphView";

type CopyFormat = "json" | "pretty" | "markdown" | "link";

const COPY_FORMATS: CopyFormat[] = ["json", "pretty", "markdown", "link"];
const COPY_FORMAT_STORAGE_KEY = "atlas.derivation.copyFormat";



const KIND_META: Record<ProjectionNodeKind, { icon: typeof Boxes; tone: string }> = {
  core: { icon: Atom, tone: "text-primary border-primary/40 bg-primary/10" },
  domain: { icon: Boxes, tone: "text-sky-400 border-sky-500/30 bg-sky-500/10" },
  registry: { icon: Database, tone: "text-emerald-400 border-emerald-500/30 bg-emerald-500/10" },
  system: { icon: CircuitBoard, tone: "text-indigo-400 border-indigo-500/30 bg-indigo-500/10" },
  frontier: { icon: HelpCircle, tone: "text-muted-foreground border-border bg-muted/40" },
  "adjacent-hub": { icon: Sparkles, tone: "text-amber-400 border-amber-500/30 bg-amber-500/10" },
};

function LinkGroup({
  title,
  links,
  onSelect,
}: {
  title: string;
  links: NodeLink[];
  onSelect: (id: string) => void;
}) {
  if (!links.length) return null;
  return (
    <div>
      <p className="text-[9.5px] uppercase tracking-[0.18em] text-muted-foreground mb-1.5">{title}</p>
      <ul className="space-y-1.5">
        {links.map((l, i) => {
          const Icon = KIND_META[l.kind].icon;
          const clickable = Boolean(l.nodeId);
          return (
            <li key={`${l.nodeId ?? l.label}-${i}`}>
              <button
                type="button"
                disabled={!clickable}
                onClick={() => l.nodeId && onSelect(l.nodeId)}
                className={cn(
                  "w-full text-left rounded-xl border border-border/50 bg-card/40 backdrop-blur-sm px-2.5 py-2 transition flex items-start gap-2",
                  clickable && "hover:border-primary/40 hover:bg-card/70",
                )}
              >
                <span className={cn("shrink-0 grid place-items-center h-5 w-5 rounded-md border", KIND_META[l.kind].tone)}>
                  <Icon className="h-3 w-3" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[12px] font-semibold capitalize leading-tight">{l.label}</span>
                  <span className="block text-[10.5px] text-muted-foreground leading-snug mt-0.5">{l.relation}</span>
                </span>
                {clickable && <ArrowRight className="shrink-0 h-3.5 w-3.5 text-muted-foreground mt-0.5" />}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function NodeDetailPanel({
  tree,
  nodeId,
  onSelect,
  onClose,
}: {
  tree: ProjectionTree;
  nodeId: string | null;
  onSelect: (id: string) => void;
  onClose: () => void;
}) {
  const detail = nodeId ? describeNode(tree, nodeId) : undefined;
  const [copied, setCopied] = useState<CopyFormat | null>(null);
  const [preferredFormat, setPreferredFormat] = useState<CopyFormat | null>(null);
  const [exportFormat, setExportFormat] = useState<DerivationFileFormat | null>(null);
  const [customFilename, setCustomFilename] = useState("");

  // Read the last used copy format after hydration to avoid SSR mismatch.
  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(COPY_FORMAT_STORAGE_KEY);
      if (stored && COPY_FORMATS.includes(stored as CopyFormat)) {
        setPreferredFormat(stored as CopyFormat);
      }
    } catch {
      /* storage unavailable */
    }
  }, []);

  const defaultFilename = useMemo(() => {
    if (!nodeId) return "";
    const snippet = buildDerivationSnippet(tree, nodeId);
    if (!snippet) return "";
    const ext = exportFormat ?? "json";
    const safeHub = (snippet.hub.name ?? snippet.hub.id).replace(/[^a-z0-9_-]/gi, "-");
    const safeNode = snippet.node.label.replace(/[^a-z0-9_-]/gi, "-");
    return `${safeHub}_${safeNode}_${snippet.node.id.replace(/:/g, "-")}_derivation.${ext}`;
  }, [tree, nodeId, exportFormat]);

  const validation = useMemo(
    () => (nodeId && detail ? validateNodeDerivation(tree, nodeId) : null),
    [tree, nodeId, detail],
  );

  const copyDerivation = async (format: CopyFormat) => {
    if (!nodeId) return;
    const check = validateNodeDerivation(tree, nodeId);
    if (!check.ok) {
      toast.error("Derivation failed validation", {
        description: `${check.errors.length} invalid field${check.errors.length === 1 ? "" : "s"}: ${check.errors
          .slice(0, 3)
          .map((i) => i.path)
          .join(", ")}`,
      });
      return;
    }
    const snippet = check.snippet;
    if (!snippet) return;

    let text: string | undefined;
    let description = `${snippet.chain.length} steps from Core to ${snippet.node.label}.`;
    let title = "Derivation chain copied";

    if (format === "link") {
      const share = buildDerivationShareLink(tree, nodeId);
      if (!share) return;
      if (!share.ok) {
        toast.error("Link blocked — derivation failed validation", {
          description: share.reason,
        });
        return;
      }
      text = share.url;
      title = "Shareable link copied";
      description = share.includedPayload
        ? "Opens this node's panel with the derivation payload attached."
        : "Derivation too large to embed — the link still reopens this node.";
    } else if (format === "pretty") {
      text = formatDerivationText(tree, nodeId);
      title = "Derivation copied as text";
    } else if (format === "markdown") {
      text = formatDerivationMarkdown(tree, nodeId);
      title = "Derivation copied as Markdown";
      description = `Ready to paste into docs or a ticket. ${description}`;
    } else {
      text = JSON.stringify(snippet, null, 2);
    }
    if (!text) return;


    if (check.warnings.length) {
      description += ` ${check.warnings.length} warning${check.warnings.length === 1 ? "" : "s"}.`;
    }

    try {
      await navigator.clipboard.writeText(text);
      setCopied(format);
      setPreferredFormat(format);
      try {
        window.localStorage.setItem(COPY_FORMAT_STORAGE_KEY, format);
      } catch {
        /* storage unavailable */
      }
      setTimeout(() => setCopied(null), 1800);
      toast.success(title, { description });
    } catch {
      toast.error("Clipboard unavailable", { description: "Copy blocked by the browser." });
    }
  };

  const handleExport = (format: DerivationFileFormat) => {
    if (!nodeId) return;
    const check = validateNodeDerivation(tree, nodeId);
    if (!check.ok) {
      toast.error("Derivation failed validation", {
        description: "Fix the highlighted fields before exporting.",
      });
      return;
    }
    setExportFormat(format);
    setCustomFilename("");
  };

  const confirmExport = () => {
    if (!nodeId || !exportFormat) return;
    let filename = customFilename.trim() || defaultFilename;
    const ext = `.${exportFormat}`;
    if (!filename.toLowerCase().endsWith(ext)) {
      filename = `${filename}${ext}`;
    }
    const result = downloadDerivation(tree, nodeId, exportFormat, filename);
    if (result.ok) {
      toast.success("Derivation exported", { description: result.filename });
      setExportFormat(null);
      setCustomFilename("");
    } else {
      toast.error("Export failed", { description: result.reason });
    }
  };



  return (
    <Sheet open={Boolean(detail)} onOpenChange={(o) => !o && onClose()}>
      <SheetContent
        side="right"
        className="w-full sm:max-w-md overflow-y-auto border-border/60 bg-background/80 backdrop-blur-2xl p-0"
      >
        {detail && (
          <div className="p-5 space-y-5">
            <SheetHeader className="space-y-0 text-left p-0">
              <div className="flex items-start gap-2.5">
                <span
                  className={cn(
                    "shrink-0 grid place-items-center h-8 w-8 rounded-xl border",
                    KIND_META[detail.node.kind].tone,
                  )}
                >
                  {(() => {
                    const Icon = KIND_META[detail.node.kind].icon;
                    return <Icon className="h-4 w-4" />;
                  })()}
                </span>
                <div className="min-w-0">
                  <p className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                    {detail.kindLabel}
                    {detail.node.badge ? ` · ${detail.node.badge}` : ""}
                  </p>
                  <SheetTitle className="text-[15px] font-semibold leading-snug capitalize">
                    {detail.node.label}
                  </SheetTitle>
                  {detail.owns && (
                    <p className="text-[11.5px] text-muted-foreground leading-snug mt-1">{detail.owns}</p>
                  )}
                </div>
              </div>
            </SheetHeader>

            <div className="rounded-xl border border-border/50 bg-muted/20 px-3 py-2.5">
              <div className="flex items-center justify-between gap-2 mb-1">
                <p className="text-[9.5px] uppercase tracking-[0.18em] text-muted-foreground">Derivation</p>
                <div className="flex items-center gap-1 flex-wrap justify-end">
                  {([
                    { format: "link" as const, short: "Share", icon: Link2, title: "Copy a link that opens this node's derivation panel" },
                    { format: "pretty" as const, short: "Pretty", icon: FileText, title: "Copy the derivation chain as human-readable text" },
                    { format: "markdown" as const, short: "Markdown", icon: Hash, title: "Copy the derivation formatted for docs and tickets" },
                    { format: "json" as const, short: "JSON", icon: Copy, title: "Copy the full derivation chain as JSON" },
                  ]).map(({ format, short, icon: Icon, title }) => (
                    <button
                      key={format}
                      type="button"
                      onClick={() => void copyDerivation(format)}
                      title={preferredFormat === format ? `${title} (last used)` : title}
                      className={cn(
                        "flex items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-semibold transition",
                        copied === format
                          ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-400"
                          : preferredFormat === format
                            ? "border-primary/50 bg-primary/10 text-foreground hover:border-primary/70"
                            : "border-border/60 bg-card/40 text-muted-foreground hover:text-foreground hover:border-primary/40",
                      )}
                    >
                      {copied === format ? <Check className="h-3 w-3" /> : <Icon className="h-3 w-3" />}
                      {copied === format ? "Copied" : short}
                    </button>
                  ))}
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button
                        type="button"
                        title="Export the derivation as a file"
                        className="flex items-center gap-1 rounded-lg border border-border/60 bg-card/40 px-2 py-1 text-[10px] font-semibold text-muted-foreground transition hover:text-foreground hover:border-primary/40"
                      >
                        <Download className="h-3 w-3" />
                        Export
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent
                      align="end"
                      className="min-w-44 border-border/60 bg-background/90 backdrop-blur-2xl"
                    >
                      {([
                        { format: "json" as const, label: "Export .json", hint: "Structured payload" },
                        { format: "txt" as const, label: "Export .txt", hint: "Readable chain" },
                        { format: "md" as const, label: "Export .md", hint: "Docs and tickets" },
                      ]).map(({ format, label, hint }) => (
                        <DropdownMenuItem
                          key={format}
                          onSelect={() => handleExport(format)}
                          className="text-[11.5px] gap-2"
                        >
                          <Download className="h-3 w-3 text-muted-foreground" />
                          <span className="flex-1">{label}</span>
                          <span className="text-[9.5px] uppercase tracking-[0.14em] text-muted-foreground">
                            {hint}
                          </span>
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>

                </div>
              </div>

              <p className="text-[11.5px] text-muted-foreground/90 leading-snug italic">{detail.derivation}</p>

              {validation && (
                <div
                  className={cn(
                    "mt-2.5 rounded-lg border px-2.5 py-2",
                    validation.errors.length
                      ? "border-destructive/40 bg-destructive/10"
                      : validation.warnings.length
                        ? "border-amber-500/35 bg-amber-500/10"
                        : "border-emerald-500/30 bg-emerald-500/10",
                  )}
                >
                  <div className="flex items-center gap-1.5">
                    {validation.errors.length ? (
                      <ShieldAlert className="h-3 w-3 text-destructive" />
                    ) : validation.warnings.length ? (
                      <AlertTriangle className="h-3 w-3 text-amber-400" />
                    ) : (
                      <ShieldCheck className="h-3 w-3 text-emerald-400" />
                    )}
                    <p
                      className={cn(
                        "text-[10px] font-semibold uppercase tracking-[0.14em]",
                        validation.errors.length
                          ? "text-destructive"
                          : validation.warnings.length
                            ? "text-amber-400"
                            : "text-emerald-400",
                      )}
                    >
                      {validation.errors.length
                        ? `Schema invalid · ${validation.errors.length} error${validation.errors.length === 1 ? "" : "s"}`
                        : validation.warnings.length
                          ? `Schema valid · ${validation.warnings.length} warning${validation.warnings.length === 1 ? "" : "s"}`
                          : "Schema valid"}
                    </p>
                  </div>
                  {validation.issues.length > 0 && (
                    <ul className="mt-1.5 space-y-1">
                      {validation.issues.map((issue: DerivationIssue, i: number) => (
                        <li key={`${issue.path}-${i}`} className="flex items-start gap-1.5 text-[10.5px] leading-snug">
                          <code
                            className={cn(
                              "shrink-0 rounded px-1 py-px font-mono text-[9.5px]",
                              issue.severity === "error"
                                ? "bg-destructive/20 text-destructive"
                                : "bg-amber-500/20 text-amber-300",
                            )}
                          >
                            {issue.path}
                          </code>
                          <span className="text-muted-foreground">{issue.message}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  {validation.errors.length > 0 && (
                    <p className="mt-1.5 text-[10px] text-destructive/80">Export is blocked until these fields are valid.</p>
                  )}
                </div>
              )}
            </div>


            {detail.fields.length > 0 && (
              <div>
                <p className="text-[9.5px] uppercase tracking-[0.18em] text-muted-foreground mb-1.5">Core fields</p>
                <dl className="space-y-2">
                  {detail.fields.map((f) => (
                    <div key={f.label} className="rounded-xl border border-border/50 bg-card/40 px-2.5 py-2">
                      <dt className="text-[9.5px] uppercase tracking-wider text-muted-foreground">{f.label}</dt>
                      <dd
                        className={cn(
                          "text-[11.5px] leading-snug mt-0.5",
                          f.mono && "font-mono text-[11px] break-all",
                        )}
                      >
                        {f.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}

            <div>
              <p className="text-[9.5px] uppercase tracking-[0.18em] text-muted-foreground mb-1.5">
                Derivation rules
              </p>
              <ol className="space-y-1.5">
                {detail.rules.map((r, i) => (
                  <li key={r} className="flex gap-2 text-[11.5px] leading-snug text-muted-foreground">
                    <span className="num shrink-0 tabular-nums text-[10px] text-muted-foreground/60 mt-0.5">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <span>{r}</span>
                  </li>
                ))}
              </ol>
            </div>

            {nodeId && <TraceGraphView tree={tree} nodeId={nodeId} onSelect={onSelect} />}

            <div className="space-y-3">
              <LinkGroup title="Domains" links={detail.links.domains} onSelect={onSelect} />
              <LinkGroup title="Registries" links={detail.links.registries} onSelect={onSelect} />
              <LinkGroup title="Systems" links={detail.links.systems} onSelect={onSelect} />
              <LinkGroup title="Adjacent hubs" links={detail.links.adjacentHubs} onSelect={onSelect} />
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-full flex items-center justify-center gap-1.5 text-[11px] font-semibold rounded-lg px-2.5 py-2 border border-border/60 text-muted-foreground hover:text-foreground transition"
            >
              <X className="h-3.5 w-3.5" /> Close
            </button>
          </div>
        )}
      </SheetContent>

      <Dialog open={Boolean(exportFormat)} onOpenChange={(o) => !o && setExportFormat(null)}>
        <DialogContent className="border-border/60 bg-background/90 backdrop-blur-2xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-[14px] font-semibold">Export derivation</DialogTitle>
            <DialogDescription className="text-[11.5px] text-muted-foreground">
              Choose a filename for the {exportFormat?.toUpperCase()} export. Leave blank to use the generated default.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="export-filename" className="text-[10.5px] uppercase tracking-[0.14em] text-muted-foreground">
                Filename
              </Label>
              <Input
                id="export-filename"
                value={customFilename}
                onChange={(e) => setCustomFilename(e.target.value)}
                placeholder={defaultFilename}
                className="h-9 text-[12px] bg-card/40 border-border/60 focus-visible:ring-primary/30"
              />
              <p className="text-[10px] text-muted-foreground">
                Extension {exportFormat ? `.${exportFormat}` : ""} is added automatically if omitted.
              </p>
            </div>
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <button
              type="button"
              onClick={() => setExportFormat(null)}
              className="rounded-lg border border-border/60 px-3 py-2 text-[11px] font-semibold text-muted-foreground hover:text-foreground transition"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={confirmExport}
              className="rounded-lg bg-primary px-3 py-2 text-[11px] font-semibold text-primary-foreground hover:bg-primary/90 transition"
            >
              Download
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Sheet>
  );
}
