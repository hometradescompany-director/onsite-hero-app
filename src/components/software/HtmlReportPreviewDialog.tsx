// Preview the rendered HTML export before it leaves the machine.
// The document is shown in a sandboxed iframe (no scripts, no same-origin),
// so previewing is as read-only as the report it presents.
import { Download, Loader2, Printer, X } from "lucide-react";
import { useRef } from "react";
import { Button } from "@/components/ui/button";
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

export function HtmlReportPreviewDialog({
  open,
  onClose,
  html,
  filename,
  redacted,
  onDownload,
}: Props) {
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const handlePrint = () => {
    const cw = iframeRef.current?.contentWindow;
    if (!cw) return;
    cw.focus();
    cw.print();
  };

  if (!open) return null;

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
              srcDoc={html}
              sandbox=""
              className="h-full w-full border-0"
            />
          ) : (
            <div className="flex h-full items-center justify-center gap-2 text-[12px] text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> Rendering report…
            </div>
          )}
        </div>

        <footer className="flex items-center justify-end gap-2 border-t border-border p-3">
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
        </footer>
      </div>
    </div>
  );
}
