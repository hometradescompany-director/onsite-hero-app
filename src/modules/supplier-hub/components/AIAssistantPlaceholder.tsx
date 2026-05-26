import { Sparkles } from "lucide-react";

const SUGGESTIONS = [
  "Generate material list from a scope of works",
  "Compare PowerPass vs A & D for roofing pack",
  "Suggest substitutes for backordered PVC fittings",
  "Forecast delivery delays for this week's jobs",
  "Recommend optimal order timing for Smith St re-roof",
];

export function AIAssistantPlaceholder() {
  return (
    <section className="rounded-2xl border border-border bg-gradient-to-br from-primary/10 via-background to-background p-4 space-y-3">
      <div className="flex items-center gap-2">
        <div className="grid place-items-center h-9 w-9 rounded-xl bg-primary/15 text-primary">
          <Sparkles className="h-4 w-4" />
        </div>
        <div className="flex-1">
          <p className="font-semibold text-sm">Procurement Assistant</p>
          <p className="text-[11px] text-muted-foreground">
            Coming soon · UI hook only — no AI calls yet.
          </p>
        </div>
        <span className="text-[10px] px-2 py-0.5 rounded-full border border-border bg-muted text-muted-foreground">
          Preview
        </span>
      </div>

      <div className="space-y-1.5">
        {SUGGESTIONS.map((s) => (
          <button
            key={s}
            disabled
            className="w-full text-left text-xs rounded-lg border border-border bg-background/60 px-3 py-2 text-muted-foreground"
          >
            {s}
          </button>
        ))}
      </div>
    </section>
  );
}
