// HTC Hub — universal metric card.
// Animated count-up + optional delta chip. Reused on every dashboard
// (Home, Property, Customer, Job, Analytics).
import { useEffect, useRef, useState, type ComponentType, type ReactNode } from "react";
import { HtcCard } from "./HtcCard";
import { cn } from "@/lib/utils";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";

interface Props {
  label: string;
  value: number | string;
  /** Optional formatter for numeric values (e.g. currency). */
  format?: (n: number) => string;
  hint?: string;
  icon?: ComponentType<{ className?: string }>;
  tone?: "primary" | "success" | "warning" | "info" | "muted";
  delta?: { value: number; suffix?: string };
  right?: ReactNode;
  className?: string;
  live?: boolean;
}

const tones = {
  primary: "text-primary bg-primary/10",
  success: "text-success bg-success/10",
  warning: "text-warning bg-warning/10",
  info: "text-info bg-info/10",
  muted: "text-muted-foreground bg-muted/40",
} as const;

function useCountUp(target: number, active: boolean) {
  const [v, setV] = useState(active ? 0 : target);
  const start = useRef<number | null>(null);
  useEffect(() => {
    if (!active) { setV(target); return; }
    let raf = 0;
    const duration = 900;
    const from = 0;
    const step = (t: number) => {
      if (start.current === null) start.current = t;
      const p = Math.min(1, (t - start.current) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setV(from + (target - from) * eased);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, active]);
  return v;
}

export function MetricCard({
  label, value, format, hint, icon: Icon, tone = "primary", delta, right, className, live,
}: Props) {
  const numeric = typeof value === "number";
  const shown = useCountUp(numeric ? (value as number) : 0, numeric);
  const display = numeric ? (format ? format(shown) : Math.round(shown).toString()) : (value as string);
  return (
    <HtcCard variant="glass" className={cn("p-4 relative overflow-hidden", className)}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            {live && <span className="h-1.5 w-1.5 rounded-full bg-primary pulse-dot" />}
            <p className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground font-medium">{label}</p>
          </div>
          <p className="num text-2xl font-semibold mt-1.5 leading-none tracking-tight">{display}</p>
          {hint && <p className="text-[11px] text-muted-foreground mt-1.5">{hint}</p>}
        </div>
        <div className="flex flex-col items-end gap-1.5 shrink-0">
          {Icon && (
            <span className={cn("grid place-items-center h-8 w-8 rounded-xl", tones[tone])}>
              <Icon className="h-4 w-4" />
            </span>
          )}
          {delta && (
            <span className={cn(
              "num text-[10px] font-semibold inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5",
              delta.value >= 0 ? "text-success bg-success/10" : "text-destructive bg-destructive/10",
            )}>
              {delta.value >= 0 ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
              {Math.abs(delta.value)}{delta.suffix ?? "%"}
            </span>
          )}
          {right}
        </div>
      </div>
    </HtcCard>
  );
}
