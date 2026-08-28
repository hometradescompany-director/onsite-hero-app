import { cn } from "@/lib/utils";
import { HOLON_STAGE_LABEL, HOLON_STAGE_NOTE } from "@/modules/holons/stages";
import type { HolonTemplate } from "@/modules/holons/taxonomy";

/**
 * A template Holon card. Restrained by design: linework, low luminosity, a
 * derived two-letter sigil rather than a fabricated portrait, and an explicit
 * standing chip. It must never look mature enough to imply authority, and it
 * never opens a conversational surface.
 */
export function HolonTemplateCard({
  template,
  className,
  onSelect,
  selected,
}: {
  template: HolonTemplate;
  className?: string;
  onSelect?: (t: HolonTemplate) => void;
  selected?: boolean;
}) {
  const sigil = template.displayName.replace(/[^A-Za-z ]/g, "").slice(0, 2).toUpperCase();
  return (
    <button
      type="button"
      onClick={() => onSelect?.(template)}
      aria-label={`${template.displayName} — template identity, no advisory authority`}
      className={cn(
        "group flex w-full flex-col gap-2 rounded-2xl border border-dashed border-border/70 bg-card/30 p-3 text-left transition hover:border-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        selected && "border-primary/60 bg-card/60",
        className,
      )}
    >
      <span className="flex items-center gap-2">
        <span
          aria-hidden
          className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-border/60 bg-muted/40 font-mono text-[11px] font-semibold tracking-widest text-muted-foreground"
        >
          {sigil}
        </span>
        <span className="min-w-0">
          <span className="block truncate text-[13px] font-semibold text-foreground">
            {template.displayName}
          </span>
          <span className="block text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
            No. {template.number}
            {template.branch ? ` · ${template.branch}` : ""}
          </span>
        </span>
      </span>
      <span className="flex flex-wrap items-center gap-1.5">
        <span className="rounded-full border border-border/60 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
          {HOLON_STAGE_LABEL[template.maturityState]}
        </span>
        {template.historicalAliases?.length ? (
          <span className="rounded-full border border-border/40 px-2 py-0.5 text-[10px] text-muted-foreground">
            alias: {template.historicalAliases.join(", ")}
          </span>
        ) : null}
      </span>
      <span className="text-[11px] leading-snug text-muted-foreground">
        {HOLON_STAGE_NOTE[template.maturityState]}
      </span>
    </button>
  );
}
