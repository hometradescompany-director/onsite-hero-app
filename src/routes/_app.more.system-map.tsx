import { pageHead } from "@/lib/site";
import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/PageHeader";
import { CELL_REGISTRY, CELL_FLOWS, type CellImplStatus } from "@/modules/cellular-dbms";
import { ArrowRight, Circle } from "lucide-react";

export const Route = createFileRoute("/_app/more/system-map")({
  head: () => pageHead("System map", "Map of Atlas modules and how they connect."),
  component: SystemMapPage,
});

const statusTone: Record<CellImplStatus, string> = {
  Planned: "bg-muted text-muted-foreground border-border",
  Scaffolded: "bg-warning/15 text-warning border-warning/30",
  Active: "bg-success/15 text-success border-success/30",
};

function SystemMapPage() {
  return (
    <div>
      <PageHeader title="System Map" subtitle="Cellular DBMS · architecture overview" back="/more" />
      <div className="px-4 pt-3 pb-6 space-y-6">
        <section className="surface rounded-2xl border border-border p-4">
          <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground mb-1">
            Cellular DBMS Core
          </p>
          <p className="text-sm text-muted-foreground">
            Every business entity is a <span className="font-medium text-foreground">cell</span> —
            it owns data, links to other cells, has status + history, and exposes hooks for
            future automation. This page is the live map of those cells.
          </p>
        </section>

        <section>
          <h2 className="text-sm font-semibold mb-2">Primary flows</h2>
          <div className="space-y-2">
            {CELL_FLOWS.map((f) => (
              <div
                key={f.label}
                className="surface rounded-xl border border-border px-3 py-2.5"
              >
                <p className="text-[11px] uppercase tracking-wider text-muted-foreground mb-1.5">
                  {f.label}
                </p>
                <div className="flex flex-wrap items-center gap-1.5">
                  {f.chain.map((k, i) => (
                    <span key={k + i} className="flex items-center gap-1.5">
                      <span className="text-xs font-medium px-2 py-1 rounded-md bg-primary/10 text-primary border border-primary/20">
                        {k.replace("Cell", "")}
                      </span>
                      {i < f.chain.length - 1 && (
                        <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
                      )}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h2 className="text-sm font-semibold mb-2">Cells</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {CELL_REGISTRY.map((c) => (
              <article
                key={c.kind}
                className="surface rounded-2xl border border-border p-4 shadow-card flex flex-col gap-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-semibold text-sm">{c.kind}</h3>
                    <p className="text-[11px] text-muted-foreground">{c.purpose}</p>
                  </div>
                  <span
                    className={`shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium border ${statusTone[c.implStatus]}`}
                  >
                    <Circle className="h-2 w-2 fill-current" />
                    {c.implStatus}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">{c.description}</p>
                {c.linkedTo.length > 0 && (
                  <div className="pt-1 border-t border-border/60 mt-auto">
                    <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1">
                      Linked cells
                    </p>
                    <div className="flex flex-wrap gap-1">
                      {c.linkedTo.map((l) => (
                        <span
                          key={l}
                          className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground"
                        >
                          {l.replace("Cell", "")}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </article>
            ))}
          </div>
        </section>

        <p className="text-[11px] text-muted-foreground text-center pt-2">
          Scaffold only — extend each cell module to deepen behaviour.
        </p>
      </div>
    </div>
  );
}
