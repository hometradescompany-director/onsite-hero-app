// Intelligence — pillar KPI grid (5 tiles).
import type { PillarKpi } from "../types";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";

const PILLAR_ACCENT: Record<string, string> = {
  operations: "from-primary/15 to-primary/5 text-primary",
  intelligence: "from-info/15 to-info/5 text-info",
  communications: "from-success/15 to-success/5 text-success",
  strategy: "from-warning/15 to-warning/5 text-warning",
  steward: "from-muted to-background text-foreground",
};

export function PillarKpiGrid({ pillars }: { pillars: PillarKpi[] }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {pillars.map((p) => {
        const delta = p.delta7d ?? 0;
        const Trend = delta > 0 ? TrendingUp : delta < 0 ? TrendingDown : Minus;
        return (
          <div
            key={p.pillar}
            className={`rounded-2xl border border-border p-3 bg-gradient-to-br ${
              PILLAR_ACCENT[p.pillar] ?? ""
            }`}
          >
            <p className="text-[10px] uppercase tracking-wider opacity-80">{p.label}</p>
            <p className="text-2xl font-bold leading-tight mt-0.5">{p.value}</p>
            <p className="text-[10px] opacity-70">{p.unit}</p>
            <div className="flex items-center gap-1 mt-1.5 text-[10px]">
              <Trend className="h-3 w-3" />
              <span>{delta > 0 ? `+${delta}` : delta} vs prior 7d</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
