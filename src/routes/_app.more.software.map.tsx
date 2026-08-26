// Software Hub — Map lens. Declared relationships only.
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { SectionHeader, HtcCard } from "@/components/htc";
import { Chip } from "@/components/software/primitives";
import { SoftwareMap } from "@/components/software/SoftwareMap";
import { OntologyAuditTimeline } from "@/components/software/OntologyAuditTimeline";
import { StewardshipContinuityPanel } from "@/components/software/StewardshipContinuityPanel";
import { RELATIONS, nodeLabel } from "@/modules/software/registry";
import {
  ONTOLOGY_INVARIANTS,
  ONTOLOGY_LIMITS,
  ONTOLOGY_ROLES,
  ONTOLOGY_WITHHELD,
} from "@/modules/software/identity-ontology";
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
        <SectionHeader eyebrow="Separated relationship types" title="Identity · parentage · stewardship · legal ownership" />
        <HtcCard variant="glass" className="p-4 space-y-3">
          <p className="text-[11.5px] leading-relaxed text-muted-foreground">
            These four are distinct relationship types. None may be inferred from another; each is
            declared with its own provenance.
          </p>
          {ONTOLOGY_ROLES.map((r) => (
            <div key={r.role} className="rounded-lg border border-border/60 p-2.5">
              <div className="flex items-center gap-1.5">
                <span className="text-[12px] font-semibold">{r.label}</span>
                {r.relationKind ? <Chip>{r.relationKind}</Chip> : <Chip>self</Chip>}
              </div>
              <p className="mt-1 text-[11.5px] leading-snug">{r.is}</p>
              <p className="mt-1 text-[11px] italic text-muted-foreground leading-snug">{r.isNot}</p>
            </div>
          ))}
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Invariants</p>
            <ul className="mt-1 space-y-0.5">
              {ONTOLOGY_INVARIANTS.map((i) => (
                <li key={i} className="text-[11.5px] leading-snug">· {i}</li>
              ))}
            </ul>
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              Deliberately not asserted
            </p>
            <ul className="mt-1 space-y-1">
              {ONTOLOGY_WITHHELD.map((w, i) => (
                <li key={i} className="text-[11.5px] leading-snug">
                  <span className="font-medium">{nodeLabel(w.from)}</span>
                  {" → "}
                  <span className="font-medium">{nodeLabel(w.to)}</span>{" "}
                  <Chip>{w.wouldBe}</Chip>
                  <span className="block text-[11px] italic text-muted-foreground">{w.refusedBecause}</span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Limits</p>
            <ul className="mt-1 space-y-0.5">
              {ONTOLOGY_LIMITS.map((l) => (
                <li key={l} className="text-[11px] text-muted-foreground leading-snug">· {l}</li>
              ))}
            </ul>
          </div>
        </HtcCard>
      </section>

      <StewardshipContinuityPanel />

      <OntologyAuditTimeline />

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
