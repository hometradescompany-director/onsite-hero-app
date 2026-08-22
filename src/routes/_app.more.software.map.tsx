// Software Hub — Map lens. Declared relationships only.
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { SectionHeader, HtcCard } from "@/components/htc";
import { Chip } from "@/components/software/primitives";
import { SoftwareMap } from "@/components/software/SoftwareMap";
import { RELATIONS, nodeLabel } from "@/modules/software/registry";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/more/software/map")({
  head: () => ({
    meta: [
      { title: "Software Map — Atlas" },
      { name: "description", content: "Topological view of declared software objects and the relationships asserted between them." },
      { property: "og:title", content: "Software Map — Atlas" },
      { property: "og:description", content: "Nodes are declared software objects; edges are declared relationships. Nothing is invented to decorate the graph." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SoftwareMapPage,
});

const KINDS = [...new Set(RELATIONS.map((r) => r.kind))];

function SoftwareMapPage() {
  const [kind, setKind] = useState<string>("all");
  const rows = kind === "all" ? RELATIONS : RELATIONS.filter((r) => r.kind === kind);

  return (
    <div className="space-y-6 pb-6">
      <SoftwareMap />

      <section>
        <SectionHeader eyebrow="Declared edges" title="Relationship register" />
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-2 -mx-4 px-4">
          {["all", ...KINDS].map((kk) => (
            <button
              key={kk}
              onClick={() => setKind(kk)}
              className={cn(
                "shrink-0 rounded-lg border px-2.5 py-1.5 text-[10.5px] font-semibold transition",
                kind === kk
                  ? "border-primary/40 bg-primary/10 text-primary"
                  : "border-border/60 text-muted-foreground hover:text-foreground",
              )}
            >
              {kk}
            </button>
          ))}
        </div>
        <div className="space-y-2">
          {rows.map((r, i) => (
            <HtcCard key={i} variant="quiet" className="p-3">
              <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
                <span className="font-medium">{nodeLabel(r.from)}</span>
                <Chip>{r.kind}</Chip>
                <span className="font-medium">{nodeLabel(r.to)}</span>
                <Chip className="ml-auto">{r.confidence}</Chip>
              </div>
              {r.note && <p className="mt-1 text-[11px] italic text-muted-foreground">{r.note}</p>}
            </HtcCard>
          ))}
        </div>
      </section>
    </div>
  );
}
