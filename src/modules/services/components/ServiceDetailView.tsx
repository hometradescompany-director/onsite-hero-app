// Full detail view of a service: header, descriptions, inclusions/exclusions,
// upsells, pricing summary, and SOP placeholder. Reusable inside drawers,
// modals, or full pages — no route knowledge inside.
import { Check, X, Sparkles, ShieldCheck, AlertTriangle, Gauge } from "lucide-react";
import { ServicePricingSummary } from "./ServicePricingSummary";
import { ServiceSopSection } from "./ServiceSopSection";
import { formatMoney } from "../lib/pricing";
import type { Service } from "../types";

export function ServiceDetailView({ service }: { service: Service }) {
  return (
    <div className="space-y-4">
      <header className="rounded-2xl border border-border bg-[var(--surface)] shadow-card p-5">
        <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">{service.category}</p>
        <h1 className="text-xl font-semibold mt-1">{service.title}</h1>
        <p className="text-sm text-muted-foreground mt-1">{service.shortDescription}</p>

        <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2">
          <Meta icon={Gauge} label="Difficulty" value={service.difficultyLevel} />
          <Meta icon={AlertTriangle} label="Risk" value={service.riskLevel} />
          <Meta icon={ShieldCheck} label="Warranty" value={service.warrantyPeriod} />
          <Meta icon={Sparkles} label="Active" value={service.active ? "Yes" : "No"} />
        </div>
      </header>

      <section className="rounded-2xl border border-border bg-[var(--surface)] shadow-card p-4 space-y-3">
        <div>
          <h2 className="text-xs uppercase tracking-wider text-muted-foreground mb-1">Customer description</h2>
          <p className="text-sm">{service.shortDescription}</p>
        </div>
        <div>
          <h2 className="text-xs uppercase tracking-wider text-muted-foreground mb-1">Internal notes</h2>
          <p className="text-sm text-muted-foreground whitespace-pre-wrap">{service.internalDescription}</p>
        </div>
      </section>

      <section className="grid sm:grid-cols-2 gap-3">
        <div className="rounded-2xl border border-border bg-[var(--surface)] shadow-card p-4">
          <h2 className="text-xs uppercase tracking-wider text-muted-foreground mb-2">Inclusions</h2>
          <ul className="space-y-1.5">
            {service.inclusions.map((i) => (
              <li key={i} className="text-sm flex gap-2">
                <Check className="h-4 w-4 text-primary shrink-0 mt-0.5" /> <span>{i}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-2xl border border-border bg-[var(--surface)] shadow-card p-4">
          <h2 className="text-xs uppercase tracking-wider text-muted-foreground mb-2">Exclusions</h2>
          <ul className="space-y-1.5">
            {service.exclusions.map((i) => (
              <li key={i} className="text-sm flex gap-2">
                <X className="h-4 w-4 text-destructive shrink-0 mt-0.5" /> <span>{i}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <ServicePricingSummary service={service} />

      {service.upsells.length > 0 && (
        <section className="rounded-2xl border border-border bg-[var(--surface)] shadow-card p-4">
          <h2 className="text-xs uppercase tracking-wider text-muted-foreground mb-2 inline-flex items-center gap-1.5">
            <Sparkles className="h-3 w-3" /> Upsells & add-ons
          </h2>
          <ul className="space-y-2">
            {service.upsells.map((u) => (
              <li key={u.id} className="flex items-start justify-between gap-3 rounded-xl border border-border p-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium">{u.title}</p>
                  {u.description && <p className="text-xs text-muted-foreground mt-0.5">{u.description}</p>}
                </div>
                <p className="text-sm font-semibold tabular-nums shrink-0">
                  {u.price > 0 ? `+${formatMoney(u.price)}` : "Quote"}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}

      <ServiceSopSection service={service} />

      {service.tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {service.tags.map((t) => (
            <span key={t} className="text-[10px] px-2 py-0.5 rounded-full bg-muted border border-border text-muted-foreground">
              #{t}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

function Meta({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-xl border border-border bg-background p-2.5">
      <p className="text-[10px] uppercase tracking-wider text-muted-foreground inline-flex items-center gap-1">
        <Icon className="h-3 w-3" /> {label}
      </p>
      <p className="text-xs font-medium mt-0.5">{value}</p>
    </div>
  );
}
