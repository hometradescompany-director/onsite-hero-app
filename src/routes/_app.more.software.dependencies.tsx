// Software Hub — Dependency topology and health.
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { AlertTriangle } from "lucide-react";
import { HtcCard, SectionHeader } from "@/components/htc";
import { Chip, FieldValue, KV } from "@/components/software/primitives";
import { DEPENDENCIES, MODULES, PRODUCTS, nodeLabel } from "@/modules/software/registry";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/more/software/dependencies")({
  head: () => ({
    meta: [
      { title: "Dependencies — Atlas" },
      { name: "description", content: "Direct, transitive and external dependencies with version constraints, concerns, single points of failure and unknown purpose." },
      { property: "og:title", content: "Dependencies — Atlas" },
      { property: "og:description", content: "Trace product → repository → module → dependency → external system, and back again." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: DependenciesPage,
});

const CLASSES = ["all", "direct", "transitive", "external", "platform"] as const;

function DependenciesPage() {
  const [cls, setCls] = useState<string>("all");
  const rows = cls === "all" ? DEPENDENCIES : DEPENDENCIES.filter((d) => d.dependencyClass === cls);
  const spof = DEPENDENCIES.filter((d) => d.singlePointOfFailure);

  return (
    <div className="space-y-6 pb-6">
      <SectionHeader eyebrow="Trace" title="Dependency chain" />
      <HtcCard variant="glass" className="p-4">
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          {["Product", "Repository", "Module", "Dependency", "External system"].map((s, i, a) => (
            <span key={s} className="flex items-center gap-1.5">
              <Chip>{s}</Chip>
              {i < a.length - 1 && <span className="text-muted-foreground/50">→</span>}
            </span>
          ))}
        </div>
        <p className="mt-2 text-[11.5px] text-muted-foreground">
          {PRODUCTS.length} products · {MODULES.length} modules · {DEPENDENCIES.length} declared
          dependencies. Transitive dependencies are not yet resolved — that absence is
          <span className="text-amber-400/90"> not-yet-declared</span>, not zero.
        </p>
      </HtcCard>

      {spof.length > 0 && (
        <HtcCard variant="quiet" className="p-3.5 border-amber-500/30">
          <p className="flex items-center gap-1.5 text-[12px] font-semibold text-amber-400">
            <AlertTriangle className="h-3.5 w-3.5" /> Single points of failure
          </p>
          <ul className="mt-1 space-y-0.5">
            {spof.map((d) => (
              <li key={d.id} className="text-[11.5px] text-muted-foreground">— {d.name}</li>
            ))}
          </ul>
        </HtcCard>
      )}

      <section>
        <SectionHeader eyebrow="Registry" title="Dependencies" />
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-2 -mx-4 px-4">
          {CLASSES.map((c) => (
            <button
              key={c}
              onClick={() => setCls(c)}
              className={cn(
                "shrink-0 rounded-lg border px-2.5 py-1.5 text-[10.5px] font-semibold transition",
                cls === c
                  ? "border-primary/40 bg-primary/10 text-primary"
                  : "border-border/60 text-muted-foreground hover:text-foreground",
              )}
            >
              {c}
            </button>
          ))}
        </div>
        <div className="space-y-2">
          {rows.map((d) => (
            <HtcCard key={d.id} variant="quiet" className="p-3.5 space-y-2">
              <div className="flex items-center gap-2">
                <p className="text-[12.5px] font-semibold flex-1 truncate">{d.name}</p>
                <Chip>{d.dependencyClass}</Chip>
                {d.singlePointOfFailure && (
                  <Chip className="border-amber-500/30 bg-amber-500/10 text-amber-400">spof</Chip>
                )}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <KV label="Version constraint"><FieldValue field={d.versionConstraint} /></KV>
                <KV label="Abandoned"><FieldValue field={d.abandoned} render={(v) => (v ? "yes" : "no")} /></KV>
              </div>
              <KV label="Purpose"><FieldValue field={d.purpose} /></KV>
              <KV label="Used by">
                <p className="text-[11.5px] text-muted-foreground">{d.usedBy.map(nodeLabel).join(" · ")}</p>
              </KV>
              {d.concerns.length > 0 && (
                <KV label="Concerns">
                  <ul className="space-y-0.5">
                    {d.concerns.map((c) => (
                      <li key={c} className="text-[11.5px] text-amber-400/90">— {c}</li>
                    ))}
                  </ul>
                </KV>
              )}
            </HtcCard>
          ))}
        </div>
      </section>
    </div>
  );
}
