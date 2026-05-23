// Compact, reusable service card. Used in catalogue grids, quote builders,
// and any picker that needs to surface a service summary.
import { Clock, ShieldCheck, AlertTriangle, Tag } from "lucide-react";
import { computeServicePricing, formatMoney } from "../lib/pricing";
import type { Service } from "../types";

interface ServiceCardProps {
  service: Service;
  onClick?: (service: Service) => void;
  selected?: boolean;
}

export function ServiceCard({ service, onClick, selected }: ServiceCardProps) {
  const pricing = computeServicePricing(service);

  return (
    <button
      type="button"
      onClick={() => onClick?.(service)}
      className={`text-left w-full rounded-2xl border bg-[var(--surface)] p-4 shadow-card transition-colors ${
        selected ? "border-primary ring-1 ring-primary/40" : "border-border hover:border-primary/40"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">{service.category}</p>
          <h3 className="text-sm font-semibold mt-0.5 truncate">{service.title}</h3>
        </div>
        <div className="text-right shrink-0">
          <p className="text-sm font-semibold tabular-nums">{formatMoney(pricing.sellPrice)}</p>
          <p className="text-[10px] text-muted-foreground">ex-GST</p>
        </div>
      </div>

      <p className="text-xs text-muted-foreground mt-2 line-clamp-2">{service.shortDescription}</p>

      <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[10px]">
        <Chip icon={Clock}>{service.defaultLabourHours}h</Chip>
        <Chip icon={ShieldCheck}>{service.warrantyPeriod}</Chip>
        {service.riskLevel !== "Low" && (
          <Chip icon={AlertTriangle} tone={service.riskLevel === "Very High" ? "destructive" : "warning"}>
            {service.riskLevel} risk
          </Chip>
        )}
        {service.tags.slice(0, 2).map((t) => (
          <Chip key={t} icon={Tag}>{t}</Chip>
        ))}
      </div>
    </button>
  );
}

function Chip({
  icon: Icon,
  children,
  tone,
}: {
  icon: React.ComponentType<{ className?: string }>;
  children: React.ReactNode;
  tone?: "warning" | "destructive";
}) {
  const cls =
    tone === "destructive"
      ? "bg-destructive/10 text-destructive border-destructive/30"
      : tone === "warning"
      ? "bg-[var(--warning,theme(colors.amber.500))]/10 text-amber-600 border-amber-500/30"
      : "bg-muted text-muted-foreground border-border";
  return (
    <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full border ${cls}`}>
      <Icon className="h-3 w-3" />
      {children}
    </span>
  );
}
