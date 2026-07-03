// HTC Hub — premium visual design primitives.
// Reusable across every module (libraries, intelligence, workbench, etc.).
// Pure presentational; wire data at the call-site.

import * as React from "react";
import { cn } from "@/lib/utils";
import { AlertTriangle, Inbox, Loader2, Search, X, ChevronRight } from "lucide-react";

/* ------------------------------- MetricCard ------------------------------- */
export interface MetricCardProps {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  icon?: React.ReactNode;
  tone?: "default" | "success" | "warning" | "danger" | "info";
  className?: string;
}
const TONE_BG: Record<NonNullable<MetricCardProps["tone"]>, string> = {
  default: "bg-secondary text-secondary-foreground",
  success: "bg-success/15 text-success",
  warning: "bg-warning/15 text-warning",
  danger: "bg-destructive/15 text-destructive",
  info: "bg-info/15 text-info",
};
export function MetricCard({ label, value, hint, icon, tone = "default", className }: MetricCardProps) {
  return (
    <div className={cn("surface rounded-2xl border border-border p-4 shadow-card", className)}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-[11px] uppercase tracking-wider font-medium text-muted-foreground">{label}</p>
        {icon && (
          <span className={cn("grid place-items-center h-8 w-8 rounded-xl", TONE_BG[tone])}>{icon}</span>
        )}
      </div>
      <p className="text-2xl font-bold mt-2 tabular-nums">{value}</p>
      {hint && <p className="text-xs text-muted-foreground mt-1">{hint}</p>}
    </div>
  );
}

/* -------------------------------- ModuleCard ------------------------------- */
export interface ModuleCardProps {
  title: string;
  subtitle?: string;
  meta?: React.ReactNode;
  actions?: React.ReactNode;
  onClick?: () => void;
  children?: React.ReactNode;
  className?: string;
  warning?: boolean;
}
export function ModuleCard({ title, subtitle, meta, actions, onClick, children, className, warning }: ModuleCardProps) {
  const Root: React.ElementType = onClick ? "button" : "div";
  return (
    <Root
      onClick={onClick}
      className={cn(
        "surface w-full text-left rounded-2xl border p-4 shadow-card transition-all",
        onClick && "hover:border-primary/40 hover:shadow-glow active:scale-[0.99]",
        warning ? "border-warning/40" : "border-border",
        className,
      )}
    >
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <div className="min-w-0">
          <h3 className="font-semibold tracking-tight truncate">{title}</h3>
          {subtitle && <p className="text-xs text-muted-foreground mt-0.5 truncate">{subtitle}</p>}
        </div>
        {(meta || actions) && (
          <div className="flex items-center gap-2 shrink-0">
            {meta}
            {actions}
          </div>
        )}
      </div>
      {children && <div className="mt-3">{children}</div>}
    </Root>
  );
}

/* ------------------------------- StatusPill ------------------------------- */
export function StatusPill({
  tone = "default",
  children,
  className,
}: {
  tone?: "default" | "success" | "warning" | "danger" | "info" | "muted";
  children: React.ReactNode;
  className?: string;
}) {
  const map: Record<string, string> = {
    default: "bg-secondary text-secondary-foreground",
    muted: "bg-muted text-muted-foreground",
    success: "bg-success/15 text-success",
    warning: "bg-warning/15 text-warning",
    danger: "bg-destructive/15 text-destructive",
    info: "bg-info/15 text-info",
  };
  return (
    <span className={cn("inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium uppercase tracking-wide", map[tone], className)}>
      {children}
    </span>
  );
}

/* ---------------------------- HealthScoreIndicator ---------------------------- */
export function HealthScoreIndicator({ score, size = 44 }: { score: number; size?: number }) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const tone = clamped >= 80 ? "text-success" : clamped >= 50 ? "text-warning" : "text-destructive";
  const r = size / 2 - 4;
  const c = 2 * Math.PI * r;
  const dash = (clamped / 100) * c;
  return (
    <div className="relative inline-grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} strokeWidth={3} className="stroke-border" fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          strokeWidth={3}
          className={cn("fill-none", tone)}
          stroke="currentColor"
          strokeDasharray={`${dash} ${c}`}
          strokeLinecap="round"
        />
      </svg>
      <span className={cn("absolute text-[11px] font-bold tabular-nums", tone)}>{clamped}</span>
    </div>
  );
}

/* ------------------------------ WarningPanel ------------------------------ */
export function WarningPanel({
  title,
  children,
  tone = "warning",
  icon,
  action,
}: {
  title: string;
  children?: React.ReactNode;
  tone?: "warning" | "danger" | "info";
  icon?: React.ReactNode;
  action?: React.ReactNode;
}) {
  const map = {
    warning: "border-warning/40 bg-warning/10 text-warning-foreground",
    danger: "border-destructive/40 bg-destructive/10 text-destructive-foreground",
    info: "border-info/40 bg-info/10 text-info-foreground",
  } as const;
  return (
    <div className={cn("rounded-2xl border p-3 flex items-start gap-3", map[tone])}>
      <div className="mt-0.5 shrink-0">{icon ?? <AlertTriangle className="h-4 w-4" />}</div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">{title}</p>
        {children && <div className="text-xs mt-1 opacity-90">{children}</div>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

/* ------------------------------- EmptyState ------------------------------- */
export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: React.ReactNode;
  title: string;
  description?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="surface rounded-2xl border border-dashed border-border p-8 text-center">
      <div className="grid place-items-center h-12 w-12 rounded-2xl bg-secondary text-muted-foreground mx-auto">
        {icon ?? <Inbox className="h-5 w-5" />}
      </div>
      <p className="mt-3 font-semibold">{title}</p>
      {description && <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/* ------------------------------ LoadingState ------------------------------ */
export function LoadingState({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="flex items-center gap-2 text-sm text-muted-foreground py-8 justify-center">
      <Loader2 className="h-4 w-4 animate-spin" /> {label}
    </div>
  );
}

/* -------------------------------- SearchBar -------------------------------- */
export function SearchBar({
  value,
  onChange,
  placeholder = "Search…",
  className,
  autoFocus,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  className?: string;
  autoFocus?: boolean;
}) {
  return (
    <div className={cn("relative flex items-center", className)}>
      <Search className="absolute left-3 h-4 w-4 text-muted-foreground pointer-events-none" />
      <input
        autoFocus={autoFocus}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full h-10 pl-9 pr-9 rounded-xl border border-border bg-surface text-sm focus:outline-none focus:ring-2 focus:ring-ring"
      />
      {value && (
        <button
          onClick={() => onChange("")}
          aria-label="Clear"
          className="absolute right-2 h-6 w-6 grid place-items-center rounded-md text-muted-foreground hover:bg-secondary"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}

/* -------------------------------- FilterBar -------------------------------- */
export function FilterBar({
  options,
  value,
  onChange,
  className,
}: {
  options: readonly { value: string; label: string; count?: number }[];
  value: string;
  onChange: (v: string) => void;
  className?: string;
}) {
  return (
    <div className={cn("flex gap-1.5 overflow-x-auto -mx-1 px-1 pb-1", className)}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            onClick={() => onChange(o.value)}
            className={cn(
              "whitespace-nowrap px-3 py-1.5 rounded-full text-xs font-medium border transition-colors",
              active
                ? "gradient-primary text-primary-foreground border-transparent shadow-glow"
                : "bg-secondary border-border text-muted-foreground hover:text-foreground",
            )}
          >
            {o.label}
            {typeof o.count === "number" && (
              <span className={cn("ml-1.5 tabular-nums", active ? "opacity-80" : "opacity-60")}>{o.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/* ----------------------------- StickyActionBar ----------------------------- */
export function StickyActionBar({
  children,
  className,
  top = 0,
}: {
  children: React.ReactNode;
  className?: string;
  top?: number;
}) {
  return (
    <div
      style={{ top }}
      className={cn(
        "sticky z-20 -mx-4 px-4 py-3 bg-background/85 backdrop-blur-xl border-b border-border",
        className,
      )}
    >
      {children}
    </div>
  );
}

/* -------------------------------- SideDrawer ------------------------------- */
export function SideDrawer({
  open,
  onClose,
  title,
  children,
  width = "sm:max-w-md",
}: {
  open: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  children: React.ReactNode;
  width?: string;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-background/60 backdrop-blur-sm" onClick={onClose} />
      <aside
        className={cn(
          "absolute right-0 top-0 bottom-0 w-full bg-surface-elevated border-l border-border shadow-xl flex flex-col",
          width,
        )}
      >
        <header className="flex items-center justify-between p-4 border-b border-border">
          <div className="font-semibold truncate">{title}</div>
          <button onClick={onClose} className="h-8 w-8 grid place-items-center rounded-md hover:bg-secondary">
            <X className="h-4 w-4" />
          </button>
        </header>
        <div className="flex-1 overflow-y-auto p-4">{children}</div>
      </aside>
    </div>
  );
}

/* ------------------------------ TimelineItem ------------------------------ */
export function TimelineItem({
  time,
  title,
  subtitle,
  tone = "default",
  children,
}: {
  time: string;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  tone?: "default" | "success" | "warning" | "danger" | "info";
  children?: React.ReactNode;
}) {
  const dot: Record<string, string> = {
    default: "bg-muted-foreground",
    success: "bg-success",
    warning: "bg-warning",
    danger: "bg-destructive",
    info: "bg-info",
  };
  return (
    <div className="grid grid-cols-[16px_1fr] gap-3">
      <div className="relative flex justify-center">
        <span className={cn("mt-1.5 h-2.5 w-2.5 rounded-full ring-4 ring-background", dot[tone])} />
        <span className="absolute top-4 bottom-0 w-px bg-border" />
      </div>
      <div className="pb-4 min-w-0">
        <div className="flex items-baseline justify-between gap-2">
          <p className="text-sm font-medium truncate">{title}</p>
          <p className="text-[10px] text-muted-foreground shrink-0 tabular-nums">{time}</p>
        </div>
        {subtitle && <p className="text-[11px] text-muted-foreground truncate">{subtitle}</p>}
        {children && <div className="mt-1 text-sm text-muted-foreground">{children}</div>}
      </div>
    </div>
  );
}

/* --------------------------- CardListItem (row) --------------------------- */
export function ListRow({
  leading,
  title,
  subtitle,
  trailing,
  onClick,
  className,
}: {
  leading?: React.ReactNode;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  trailing?: React.ReactNode;
  onClick?: () => void;
  className?: string;
}) {
  const Root: React.ElementType = onClick ? "button" : "div";
  return (
    <Root
      onClick={onClick}
      className={cn(
        "w-full grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-3 py-2.5 text-left rounded-xl transition-colors",
        onClick && "hover:bg-secondary",
        className,
      )}
    >
      {leading ? <div className="shrink-0">{leading}</div> : <div />}
      <div className="min-w-0">
        <p className="text-sm font-medium truncate">{title}</p>
        {subtitle && <p className="text-[11px] text-muted-foreground truncate">{subtitle}</p>}
      </div>
      <div className="shrink-0 flex items-center gap-2 text-muted-foreground">
        {trailing}
        {onClick && <ChevronRight className="h-4 w-4 opacity-50" />}
      </div>
    </Root>
  );
}
