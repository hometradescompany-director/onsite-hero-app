// Preview the rendered HTML export before it leaves the machine.
// The document is shown in a sandboxed iframe (no scripts). allow-same-origin
// is kept so the preview can highlight and scroll to search matches without
// executing any third-party code.
import { ChevronLeft, ChevronRight, Download, Loader2, Printer, Search, X } from "lucide-react";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Chip } from "@/components/software/primitives";

interface Props {
  open: boolean;
  onClose: () => void;
  /** Fully rendered, self-contained HTML document. */
  html: string;
  /** Filename the download will use. */
  filename: string;
  redacted: boolean;
  onDownload: () => void;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function highlightHtml(source: string, query: string): { html: string; count: number } {
  const term = query.trim();
  if (!term || typeof window === "undefined" || typeof DOMParser === "undefined") {
    return { html: source, count: 0 };
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(source, "text/html");

  const styleId = "htx-find-style";
  if (!doc.getElementById(styleId)) {
    const style = doc.createElement("style");
    style.id = styleId;
    style.textContent = `
      mark.htx-find-mark {
        background: rgba(255, 215, 0, 0.35);
        color: inherit;
        border-radius: 2px;
        padding: 0 1px;
      }
      mark.htx-find-mark.htx-find-active {
        background: rgba(255, 215, 0, 0.75);
        outline: 1px solid rgba(255, 215, 0, 0.9);
      }
    `;
    doc.head.appendChild(style);
  }

  const lowerTerm = term.toLowerCase();
  const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT, {
    acceptNode: (node) => {
      const parent = node.parentElement;
      if (!parent) return NodeFilter.FILTER_REJECT;
      const tag = parent.tagName.toLowerCase();
      if (["script", "style", "noscript", "title"].includes(tag)) return NodeFilter.FILTER_REJECT;
      const value = node.nodeValue ?? "";
      return value.toLowerCase().includes(lowerTerm)
        ? NodeFilter.FILTER_ACCEPT
        : NodeFilter.FILTER_REJECT;
    },
  });

  const nodes: Text[] = [];
  while (walker.nextNode()) nodes.push(walker.currentNode as Text);

  const regex = new RegExp(escapeRegExp(term), "gi");
  let count = 0;

  for (const node of nodes) {
    const text = node.nodeValue ?? "";
    regex.lastIndex = 0;
    const parts = text.split(regex);
    const matches = text.match(regex) ?? [];
    const fragment = doc.createDocumentFragment();

    parts.forEach((part, i) => {
      fragment.appendChild(doc.createTextNode(part));
      if (i < matches.length) {
        count++;
        const mark = doc.createElement("mark");
        mark.className = "htx-find-mark";
        mark.dataset.htxFind = String(count);
        mark.textContent = matches[i];
        fragment.appendChild(mark);
      }
    });

    node.parentNode?.replaceChild(fragment, node);
  }

  const output = `<!DOCTYPE html>\n${doc.documentElement.outerHTML}`;
  return { html: output, count };
}

export function HtmlReportPreviewDialog({
  open,
  onClose,
  html,
  filename,
  redacted,
  onDownload,
}: Props) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [query, setQuery] = useState("");
  const [matchIndex, setMatchIndex] = useState(0);
  const deferredQuery = useDeferredValue(query);

  const highlighted = useMemo(
    () => highlightHtml(html, deferredQuery),
    [html, deferredQuery],
  );

  useEffect(() => {
    setMatchIndex(0);
  }, [deferredQuery]);

  const scrollToMatch = (index: number) => {
    const iframe = iframeRef.current;
    if (!iframe?.contentDocument) return;
    const marks = iframe.contentDocument.querySelectorAll<HTMLElement>("mark.htx-find-mark");
    if (!marks.length) return;

    const i = ((index % marks.length) + marks.length) % marks.length;
    marks.forEach((m) => m.classList.remove("htx-find-active"));
    const active = marks[i];
    active.classList.add("htx-find-active");
    active.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  useEffect(() => {
    if (highlighted.count > 0) {
      scrollToMatch(matchIndex);
    }
  }, [highlighted.count, matchIndex]);

  const handlePrint = () => {
    const cw = iframeRef.current?.contentWindow;
    if (!cw) return;
    cw.focus();
    cw.print();
  };

  const goNext = () => setMatchIndex((i) => (highlighted.count ? (i + 1) % highlighted.count : 0));
  const goPrev = () =>
    setMatchIndex((i) =>
      highlighted.count ? (i - 1 + highlighted.count) % highlighted.count : 0,
    );

  if (!open) return null;

  const showSearchNav = deferredQuery.trim().length > 0 && highlighted.count > 0;

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-0 sm:p-6 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="HTML report preview"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-h-[94vh] sm:max-w-4xl flex-col overflow-hidden rounded-none sm:rounded-2xl border border-border bg-[var(--surface,theme(colors.background))] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-start justify-between gap-3 border-b border-border p-4">
          <div className="min-w-0 space-y-1">
            <h2 className="text-sm font-semibold">HTML report preview</h2>
            <p className="truncate font-mono text-[11px] text-muted-foreground">{filename}</p>
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              <Chip>{redacted ? "Redacted" : "Unredacted"}</Chip>
              <span className="text-[11px] text-muted-foreground">
                exactly what the downloaded file contains
              </span>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close preview"
            className="grid h-8 w-8 shrink-0 place-items-center rounded-lg hover:bg-muted"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="flex-1 overflow-hidden bg-[#080b12]">
          {html ? (
            <iframe
              ref={iframeRef}
              title="GitHub installation report preview"
              srcDoc={highlighted.html}
              sandbox="allow-same-origin"
              className="h-full w-full border-0"
            />
          ) : (
            <div className="flex h-full items-center justify-center gap-2 text-[12px] text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> Rendering report…
            </div>
          )}
        </div>

        <footer className="flex flex-col gap-3 border-t border-border p-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <div className="relative flex-1 sm:w-64">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                placeholder="Find diagnostics, repos…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="h-8 pl-8 text-xs"
                aria-label="Search report"
              />
            </div>
            {showSearchNav && (
              <>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {matchIndex + 1}/{highlighted.count}
                </span>
                <div className="flex items-center">
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-7 w-7"
                    onClick={goPrev}
                    aria-label="Previous match"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-7 w-7"
                    onClick={goNext}
                    aria-label="Next match"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </>
            )}
          </div>

          <div className="flex items-center justify-end gap-2">
            <Button size="sm" variant="outline" onClick={onClose}>
              Close
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={!html}
              onClick={handlePrint}
              aria-label="Print or save as PDF"
            >
              <Printer className="h-3.5 w-3.5" />
              Print / Save as PDF
            </Button>
            <Button size="sm" disabled={!html} onClick={onDownload}>
              <Download className="h-3.5 w-3.5" />
              Download HTML
            </Button>
          </div>
        </footer>
      </div>
    </div>
  );
}
