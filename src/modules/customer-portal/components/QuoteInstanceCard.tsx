// Single quote instance (module) card with selectable option groups.
// Extracted from portal.quote.$publicToken.tsx.
import { HtcCard } from "@/components/htc";
import { cn } from "@/lib/utils";
import type { PortalInstance, PortalOptionGroup } from "@/modules/customer-portal/lib/quote-portal.functions";

const fmt = (n: number) =>
  new Intl.NumberFormat("en-AU", { style: "currency", currency: "AUD", maximumFractionDigits: 0 }).format(n ?? 0);

export function QuoteInstanceCard({
  instance, locked, onSelect,
}: {
  instance: PortalInstance;
  locked: boolean;
  onSelect: (group: PortalOptionGroup, optionId: string) => void;
}) {
  const selectedIds = new Map(instance.selections.map((s) => [s.option_group_id, s.option_id]));
  return (
    <HtcCard variant="elevated" className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] uppercase tracking-widest text-primary">
            {instance.module?.category ?? "Module"}
          </p>
          <h3 className="text-lg font-semibold mt-0.5">{instance.label || instance.module?.name}</h3>
          {instance.module?.description && (
            <p className="text-sm text-muted-foreground mt-1">{instance.module.description}</p>
          )}
        </div>
        {instance.cached_total != null && (
          <div className="text-right shrink-0">
            <p className="text-xs text-muted-foreground">From</p>
            <p className="text-lg font-semibold">{fmt(Number(instance.cached_total))}</p>
          </div>
        )}
      </div>

      {instance.groups.length > 0 && (
        <div className="mt-5 space-y-4">
          {instance.groups.map((g) => {
            const anySelectable = g.options.some((o) => o.customer_selectable);
            const selected = selectedIds.get(g.id);
            return (
              <div key={g.id}>
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2">
                  {g.name}
                </p>
                <div className="grid sm:grid-cols-2 gap-2">
                  {g.options.map((o) => {
                    const active = selected === o.id;
                    const clickable = !locked && o.customer_selectable && anySelectable;
                    return (
                      <button
                        key={o.id}
                        disabled={!clickable}
                        onClick={() => clickable && onSelect(g, o.id)}
                        className={cn(
                          "text-left rounded-xl border p-3 transition-all",
                          active
                            ? "border-primary bg-primary/5 shadow-glow"
                            : "border-border bg-secondary/30",
                          clickable && !active && "hover:border-primary/60 hover:bg-secondary/60",
                          !clickable && "opacity-70 cursor-not-allowed",
                        )}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-sm font-medium">{o.label}</p>
                            {o.description && (
                              <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{o.description}</p>
                            )}
                          </div>
                          {Number(o.price_delta) !== 0 && (
                            <span className={cn(
                              "text-xs font-semibold whitespace-nowrap px-2 py-0.5 rounded-full",
                              Number(o.price_delta) > 0 ? "bg-primary/10 text-primary" : "bg-emerald-500/10 text-emerald-500",
                            )}>
                              {Number(o.price_delta) > 0 ? "+" : ""}{fmt(Number(o.price_delta))}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </HtcCard>
  );
}
