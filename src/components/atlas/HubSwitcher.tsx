// Atlas — Industry Hub Switcher.
// Changes which industry projection the shell speaks in. Never the substrate.
import { Link } from "@tanstack/react-router";
import { Check, Hammer, HeartPulse, Building2, Leaf, ChevronDown, Code2 } from "lucide-react";
import { useState, type ComponentType } from "react";
import { useActiveHub } from "@/atlas";
import { HUB_DIRECTORY, HUB_DIRECTORY_PATH } from "@/atlas/hub-directory";
import { cn } from "@/lib/utils";

const HUB_ICON: Record<string, ComponentType<{ className?: string }>> = {
  htc: Hammer,
  healthcare: HeartPulse,
  "property-stewardship": Building2,
  ecology: Leaf,
  "github-development-desk": Code2,
};

const ACCENT: Record<string, string> = {
  primary: "text-primary bg-primary/10 border-primary/30",
  info: "text-info bg-info/10 border-info/30",
  success: "text-success bg-success/10 border-success/30",
  warning: "text-warning bg-warning/10 border-warning/30",
};

export function HubIcon({ hubId, className }: { hubId: string; className?: string }) {
  const Icon = HUB_ICON[hubId] ?? Hammer;
  return <Icon className={className} />;
}

export function hubAccentClass(accent: string) {
  return ACCENT[accent] ?? ACCENT.primary;
}

export function HubSwitcher({ compact = false }: { compact?: boolean }) {
  const { hubId, hub, select } = useActiveHub();
  const [open, setOpen] = useState(false);

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        className={cn(
          "flex items-center gap-1.5 rounded-xl border px-2 h-8 transition",
          hubAccentClass(hub.accent),
        )}
        aria-label="Switch industry hub"
        aria-expanded={open}
      >
        <HubIcon hubId={hubId} className="h-4 w-4" />
        {!compact && (
          <span className="text-[12px] font-semibold tracking-tight max-w-[92px] truncate">
            {hub.shortName}
          </span>
        )}
        <ChevronDown className={cn("h-3 w-3 transition-transform", open && "rotate-180")} />
      </button>

      {open && (
        <>
          <button
            className="fixed inset-0 z-40 cursor-default"
            onClick={() => setOpen(false)}
            aria-label="Close hub switcher"
          />
          <div className="absolute left-0 top-10 z-50 w-[268px] glass-strong rounded-2xl border border-border/60 p-1.5 shadow-elev">
            <p className="px-2.5 pt-1.5 pb-2 text-[9px] uppercase tracking-[0.18em] text-muted-foreground">
              One substrate · {HUB_DIRECTORY.length} hubs
            </p>
            {HUB_DIRECTORY.map((h) => {
              // The federated product does not change Atlas industry context.
              if (h.kind === "external-product") {
                return (
                  <a
                    key={h.id}
                    href={h.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setOpen(false)}
                    className="w-full flex items-start gap-2.5 rounded-xl px-2.5 py-2 text-left transition hover:bg-muted/50"
                  >
                    <span className={cn("grid place-items-center h-8 w-8 rounded-lg border shrink-0", hubAccentClass(h.accent))}>
                      <HubIcon hubId={h.id} className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="text-[13px] font-semibold">{h.name}</span>
                      <span className="block text-[10.5px] text-muted-foreground leading-snug">
                        {h.tagline}
                      </span>
                    </span>
                  </a>
                );
              }
              const active = h.id === hubId;
              return (
                <button
                  key={h.id}
                  onClick={() => {
                    select(h.id);
                    setOpen(false);
                  }}
                  className={cn(
                    "w-full flex items-start gap-2.5 rounded-xl px-2.5 py-2 text-left transition",
                    active ? "bg-primary/10" : "hover:bg-muted/50",
                  )}
                >
                  <span className={cn("grid place-items-center h-8 w-8 rounded-lg border shrink-0", hubAccentClass(h.accent))}>
                    <HubIcon hubId={h.id} className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5">
                      <span className="text-[13px] font-semibold truncate">{h.shortName}</span>
                      {h.status !== "live" && (
                        <span className="text-[8px] uppercase tracking-wider px-1 py-0.5 rounded bg-muted text-muted-foreground">
                          {h.status}
                        </span>
                      )}
                    </span>
                    <span className="block text-[10.5px] text-muted-foreground leading-snug">
                      {h.tagline}
                    </span>
                  </span>
                  {active && <Check className="h-3.5 w-3.5 text-primary shrink-0 mt-1" />}
                </button>
              );
            })}
            <Link
              to={HUB_DIRECTORY_PATH}
              onClick={() => setOpen(false)}
              className="block mt-1 rounded-xl px-2.5 py-2 text-[11px] font-semibold text-primary hover:bg-muted/50"
            >
              Open Hub Registry →
            </Link>
          </div>
        </>
      )}
    </div>
  );
}
