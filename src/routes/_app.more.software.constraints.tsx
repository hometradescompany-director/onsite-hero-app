// Software Hub — Constraint registry and constraint pressure.
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { HtcCard, SectionHeader } from "@/components/htc";
import { Chip, FieldValue, KV } from "@/components/software/primitives";
import { CONSTRAINTS, PRODUCTS, REPOSITORIES, nodeLabel } from "@/modules/software/registry";
import type { ConstraintVerdict } from "@/modules/software/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/more/software/constraints")({
  head: () => ({
    meta: [
      { title: "Constraints — Atlas" },
      { name: "description", content: "Declared constraints on software: technical, security, architectural, policy and authority, with useful, overhead, obsolete or unknown-purpose verdicts." },
      { property: "og:title", content: "Constraints — Atlas" },
      { property: "og:description", content: "Software is understood partly through its freedoms and partly through the constraints imposed on it." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ConstraintsPage,
});

const VERDICT_TONE: Record<ConstraintVerdict, string> = {
  useful: "border-emerald-500/30 bg-emerald-500/10 text-emerald-400",
  overhead: "border-amber-500/30 bg-amber-500/10 text-amber-400",
  obsolete: "border-rose-500/30 bg-rose-500/10 text-rose-400",
  "unknown-purpose": "border-sky-500/30 bg-sky-500/10 text-sky-400",
};

const VERDICTS = ["all", "useful", "overhead", "obsolete", "unknown-purpose"] as const;

function ConstraintsPage() {
  const [v, setV] = useState<string>("all");
  const rows = v === "all" ? CONSTRAINTS : CONSTRAINTS.filter((c) => c.verdict === v);

  return (
    <div className="space-y-6 pb-6">
      <HtcCard variant="glass" className="p-4">
        <p className="text-[9.5px] uppercase tracking-[0.22em] text-muted-foreground/70">
          Usable state-space
        </p>
        <p className="mt-2 text-[12.5px] leading-relaxed text-muted-foreground">
          Capacity is not freedom. An object can be large and still have very little practically
          usable room once constraints consume that capacity. Nothing here is scored numerically yet
          — only observed.
        </p>
        <div className="mt-3 space-y-2">
          {[...PRODUCTS, ...REPOSITORIES]
            .filter((n) => n.usableStateSpace)
            .map((n) => (
              <div key={n.id} className="rounded-xl border border-border/60 p-3">
                <div className="flex items-center gap-2">
                  <p className="text-[12.5px] font-semibold flex-1 truncate">{n.name}</p>
                  <Chip>{n.usableStateSpace!.practicalFreedom}</Chip>
                </div>
                <p className="mt-1 text-[11.5px] text-muted-foreground">{n.usableStateSpace!.capacity}</p>
                <p className="mt-1 text-[11px] text-amber-400/90">
                  Consumed by: {n.usableStateSpace!.consumedBy.join("; ")}
                </p>
              </div>
            ))}
        </div>
      </HtcCard>

      <section>
        <SectionHeader eyebrow="Registry" title="Constraints" right={<span className="text-[10px] text-muted-foreground">surfaced, never auto-removed</span>} />
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-2 -mx-4 px-4">
          {VERDICTS.map((x) => (
            <button
              key={x}
              onClick={() => setV(x)}
              className={cn(
                "shrink-0 rounded-lg border px-2.5 py-1.5 text-[10.5px] font-semibold transition",
                v === x
                  ? "border-primary/40 bg-primary/10 text-primary"
                  : "border-border/60 text-muted-foreground hover:text-foreground",
              )}
            >
              {x}
            </button>
          ))}
        </div>
        <div className="space-y-2">
          {rows.map((c) => (
            <HtcCard key={c.id} variant="quiet" className="p-3.5 space-y-2">
              <div className="flex items-start gap-2">
                <p className="text-[12.5px] font-semibold flex-1">{c.name}</p>
                <Chip>{c.constraintType}</Chip>
                <Chip className={VERDICT_TONE[c.verdict]}>{c.verdict}</Chip>
              </div>
              <p className="text-[11.5px] text-muted-foreground leading-snug">{c.statement}</p>
              <KV label="Constrains">
                <p className="text-[11.5px] text-muted-foreground">{c.constrains.map(nodeLabel).join(" · ")}</p>
              </KV>
              <KV label="Rationale"><FieldValue field={c.rationale} /></KV>
            </HtcCard>
          ))}
        </div>
      </section>
    </div>
  );
}
