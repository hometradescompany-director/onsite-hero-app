// Atlas — Nexus Core card. Renders a derived convergence identity and its
// staged stewardship plan. Presentation only; all data is derived upstream.
import { useState } from "react";
import { GitMerge, ShieldAlert, Target, ChevronDown } from "lucide-react";
import { HtcCard } from "@/components/htc";
import { HubIcon } from "@/components/atlas/HubSwitcher";
import { INCUBATION_STAGES } from "@/atlas/core";
import { nexusCoherence, type NexusCore } from "@/atlas/nexus";
import { cn } from "@/lib/utils";

function Bar({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <div>
      <div className="flex items-center justify-between text-[10px] text-muted-foreground">
        <span className="uppercase tracking-[0.14em]">{label}</span>
        <span className="num tabular-nums text-foreground/80">{Math.round(value * 100)}%</span>
      </div>
      <div className="mt-1 h-1.5 rounded-full bg-muted overflow-hidden">
        <span className={cn("block h-full rounded-full", tone)} style={{ width: `${Math.round(value * 100)}%` }} />
      </div>
    </div>
  );
}

export function NexusCoreCard({ core }: { core: NexusCore }) {
  const [open, setOpen] = useState<"plan" | "contested" | null>(null);
  const coherence = nexusCoherence(core);

  return (
    <HtcCard variant="glass" className="p-4">
      <div className="flex items-start gap-3">
        <span className="grid place-items-center h-10 w-10 rounded-xl border border-info/30 bg-info/10 text-info shrink-0">
          <GitMerge className="h-4.5 w-4.5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <p className="text-[14px] font-semibold truncate">{core.label}</p>
            {core.hubIds.map((h) => (
              <HubIcon key={h} hubId={h} className="h-3.5 w-3.5 text-muted-foreground" />
            ))}
          </div>
          <p className="text-[11.5px] leading-snug text-muted-foreground mt-0.5">{core.identity}</p>
        </div>
      </div>

      <p className="mt-3 text-[11.5px] leading-snug text-foreground/80">{core.purpose}</p>

      <div className="mt-3 grid grid-cols-3 gap-2.5">
        <Bar label="Intensity" value={core.intensity} tone="bg-info" />
        <Bar label="Urgency" value={core.stewardshipUrgency} tone="bg-amber-500" />
        <Bar label="Coherence" value={coherence} tone="bg-primary" />
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {core.sharedPrimitives.map((p) => (
          <span key={p} className="num text-[10px] font-mono px-1.5 py-0.5 rounded-md bg-primary/10 border border-primary/25 text-primary">
            {p}
          </span>
        ))}
      </div>

      <div className="mt-3 rounded-xl border border-border/50 bg-muted/25 p-2.5">
        <p className="text-[9px] uppercase tracking-[0.16em] text-muted-foreground mb-1 flex items-center gap-1">
          <Target className="h-3 w-3" /> Irreducible responsibilities
        </p>
        <ul className="space-y-1">
          {core.responsibilities.map((r, i) => (
            <li key={i} className="text-[11px] leading-snug text-muted-foreground">— {r}</li>
          ))}
        </ul>
      </div>

      <div className="mt-2 rounded-xl border border-amber-500/25 bg-amber-500/[0.06] p-2.5">
        <p className="text-[9px] uppercase tracking-[0.16em] text-amber-400/90 mb-1 flex items-center gap-1">
          <ShieldAlert className="h-3 w-3" /> While unstewarded
        </p>
        <ul className="space-y-1">
          {core.risks.map((r, i) => (
            <li key={i} className="text-[11px] leading-snug text-muted-foreground">— {r}</li>
          ))}
        </ul>
      </div>

      <div className="mt-3 flex gap-1.5">
        {(["contested", "plan"] as const).map((k) => (
          <button
            key={k}
            onClick={() => setOpen(open === k ? null : k)}
            className={cn(
              "flex-1 text-[11px] font-semibold rounded-lg px-2.5 py-1.5 border transition flex items-center justify-center gap-1",
              open === k
                ? "border-primary/40 bg-primary/10 text-primary"
                : "border-border/60 text-muted-foreground hover:text-foreground",
            )}
          >
            {k === "plan" ? `Stewardship plan (${core.plan.length})` : `Contested (${core.contested.length})`}
            <ChevronDown className={cn("h-3 w-3 transition", open === k && "rotate-180")} />
          </button>
        ))}
      </div>

      {open === "contested" && (
        <div className="mt-2.5 space-y-2">
          {core.contested.map((c) => (
            <div key={c.kind} className="rounded-xl border border-border/50 bg-background/40 p-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="num text-[11px] font-mono text-foreground/85">{c.kind}</span>
                <span className="num text-[10px] tabular-nums text-muted-foreground">
                  fracture {Math.round(c.fracture * 100)}%
                </span>
              </div>
              <p className="text-[11px] leading-snug text-muted-foreground mt-1">{c.divergence}</p>
              <div className="mt-1.5 flex flex-wrap gap-1">
                {c.eventPrefixes.map((p) => (
                  <span key={p} className="num text-[9.5px] font-mono px-1.5 py-0.5 rounded bg-muted/60 text-muted-foreground">
                    {p}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {open === "plan" && (
        <ol className="mt-2.5 space-y-2">
          {core.plan.map((p, i) => {
            const current = p.stage === core.maturity;
            return (
              <li
                key={p.stage}
                className={cn(
                  "rounded-xl border p-2.5",
                  current ? "border-primary/40 bg-primary/[0.07]" : "border-border/50 bg-background/40",
                )}
              >
                <div className="flex items-center gap-2">
                  <span className="num text-[10px] tabular-nums text-muted-foreground w-4">{i + 1}</span>
                  <span className={cn("text-[11.5px] font-semibold", current ? "text-primary" : "text-foreground/85")}>
                    {p.stage}
                  </span>
                  {current && (
                    <span className="text-[9px] uppercase tracking-[0.14em] text-primary/80">current</span>
                  )}
                </div>
                <p className="text-[11px] leading-snug text-muted-foreground mt-1">{p.action}</p>
                <p className="text-[10.5px] leading-snug text-muted-foreground/80 mt-1">
                  <span className="text-foreground/70">Entry:</span> {p.entry}
                </p>
                <p className="text-[10.5px] leading-snug text-muted-foreground/80">
                  <span className="text-foreground/70">Exit test:</span> {p.exitTest}
                </p>
              </li>
            );
          })}
        </ol>
      )}

      <div className="mt-3 flex gap-1">
        {INCUBATION_STAGES.map((s) => (
          <span
            key={s}
            title={s}
            className={cn("h-1.5 flex-1 rounded-full", s === core.maturity ? "bg-primary" : "bg-muted")}
          />
        ))}
      </div>
      <p className="mt-1.5 text-[10px] text-muted-foreground/80">
        Enters at <span className="text-foreground/80">observe</span>. A Nexus Core creates no
        registry, schema or route until it survives challenge.
      </p>
    </HtcCard>
  );
}
