// Intelligence — pillar KPI grid (5 tiles) with inline 14-day sparkline.
import type { PillarKpi } from "../types";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";

const PILLAR_ACCENT: Record<string, string> = {
  operations: "from-primary/15 to-primary/5 text-primary",
  intelligence: "from-info/15 to-info/5 text-info",
  communications: "from-success/15 to-success/5 text-success",
  strategy: "from-warning/15 to-warning/5 text-warning",
  steward: "from-muted to-background text-foreground",
};

function Sparkline({ data }: { data: number[] }) {
  if (!data.length) return null;
  const max = Math.max(1, ...data);
  const w = 64, h = 18, step = data.length > 1 ? w / (data.length - 1) : 0;
  const pts = data
    .map((v, i) => `${(i * step).toFixed(1)},${(h - (v / max) * h).toFixed(1)}`)
    .join(" ");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-16 h-[18px] opacity-80" preserveAspectRatio="none">
      <polyline fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" points={pts} />
    </svg>
  );
}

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
            <div className="flex items-end justify-between gap-2">
              <p className="text-2xl font-bold leading-tight mt-0.5">{p.value}</p>
              {p.spark && <Sparkline data={p.spark} />}
            </div>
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
