// Review-and-approve UI for the "Improve quote wording" assistant tool.
// The AI never writes back to the quote directly — the user must Accept.
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Sparkles, Check, Copy, X, Loader2, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import { improveQuoteWording } from "./server.functions";
import { SECTION_KEYS, hasChanges, sectionsToPlainText, normaliseSections } from "./helpers";
import { SECTION_LABELS, type ImproveQuoteWordingInput, type QuoteSections } from "./types";

interface Props {
  open: boolean;
  onClose: () => void;
  original: QuoteSections;
  context?: ImproveQuoteWordingInput["context"];
  /** Called when the user accepts the improved version. */
  onAccept: (improved: QuoteSections) => void;
}

export function ImproveQuoteWordingDialog({ open, onClose, original, context, onAccept }: Props) {
  const run = useServerFn(improveQuoteWording);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [improved, setImproved] = useState<QuoteSections | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    setImproved(null);
    run({ data: { sections: normaliseSections(original), context } })
      .then((r) => { if (!cancelled) setImproved(r.sections); })
      .catch((e: unknown) => {
        if (!cancelled) setError(e instanceof Error ? e.message : "Something went wrong.");
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  const changed = improved ? hasChanges(original, improved) : false;

  const handleCopy = async () => {
    if (!improved) return;
    try {
      await navigator.clipboard.writeText(sectionsToPlainText(improved));
      toast.success("Copied improved wording");
    } catch {
      toast.error("Could not copy to clipboard");
    }
  };

  const handleAccept = () => {
    if (!improved) return;
    onAccept(improved);
    toast.success("Quote wording updated");
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-end sm:place-items-center p-0 sm:p-4 bg-black/40" onClick={onClose}>
      <div
        className="w-full sm:max-w-2xl max-h-[92vh] flex flex-col rounded-t-2xl sm:rounded-2xl bg-[var(--surface)] border border-border shadow-card"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-start justify-between gap-3 p-4 border-b border-border">
          <div className="min-w-0">
            <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground inline-flex items-center gap-1.5">
              <Sparkles className="h-3 w-3" /> Trade Assistant
            </p>
            <h2 className="text-base font-semibold mt-0.5">Improve quote wording</h2>
            <p className="text-xs text-muted-foreground mt-0.5">Review the rewrite. Scope and pricing are preserved. Nothing is saved until you accept.</p>
          </div>
          <button onClick={onClose} aria-label="Close" className="shrink-0 h-8 w-8 grid place-items-center rounded-lg hover:bg-muted">
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {loading && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground py-8 justify-center">
              <Loader2 className="h-4 w-4 animate-spin" /> Generating professional rewrite…
            </div>
          )}
          {error && !loading && (
            <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive flex items-start gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
          {improved && !loading && !changed && (
            <div className="rounded-xl border border-border bg-muted p-3 text-xs text-muted-foreground">
              The assistant returned the same wording — no changes suggested.
            </div>
          )}
          {improved && !loading && SECTION_KEYS.map((key) => (
            <section key={key}>
              <h3 className="text-[11px] uppercase tracking-wider text-muted-foreground mb-2 px-1">
                {SECTION_LABELS[key]}
              </h3>
              <div className="grid sm:grid-cols-2 gap-2">
                <div className="rounded-xl border border-border bg-background p-3">
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1">Original</p>
                  <p className="text-sm whitespace-pre-wrap leading-relaxed">
                    {original[key] || <span className="text-muted-foreground">—</span>}
                  </p>
                </div>
                <div className="rounded-xl border border-primary/40 bg-primary/5 p-3">
                  <p className="text-[10px] uppercase tracking-wider text-primary mb-1">Improved</p>
                  <p className="text-sm whitespace-pre-wrap leading-relaxed">
                    {improved[key] || <span className="text-muted-foreground">—</span>}
                  </p>
                </div>
              </div>
            </section>
          ))}
        </div>

        <footer className="p-3 border-t border-border grid grid-cols-3 gap-2">
          <button
            onClick={onClose}
            className="inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl border border-border bg-background text-sm font-medium"
          >
            <X className="h-4 w-4" /> Cancel
          </button>
          <button
            onClick={handleCopy}
            disabled={!improved || loading}
            className="inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl border border-border bg-secondary text-sm font-medium disabled:opacity-50"
          >
            <Copy className="h-4 w-4" /> Copy
          </button>
          <button
            onClick={handleAccept}
            disabled={!improved || loading || !changed}
            className="inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl gradient-primary text-primary-foreground text-sm font-semibold disabled:opacity-50"
          >
            <Check className="h-4 w-4" /> Accept
          </button>
        </footer>
      </div>
    </div>
  );
}
