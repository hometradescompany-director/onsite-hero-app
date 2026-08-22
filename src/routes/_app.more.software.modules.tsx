// Software Hub — Modules. A module may participate in more than one product.
import { createFileRoute } from "@tanstack/react-router";
import { HtcCard, SectionHeader } from "@/components/htc";
import { Chip, FieldValue, HealthGrid, KV } from "@/components/software/primitives";
import { LIFECYCLES, MODULES, nodeLabel, relationsFor } from "@/modules/software/registry";

export const Route = createFileRoute("/_app/more/software/modules")({
  head: () => ({
    meta: [
      { title: "Software Modules — Atlas" },
      { name: "description", content: "Declared software modules, the repositories that contain them and the lifecycle ladders that apply." },
      { property: "og:title", content: "Software Modules — Atlas" },
      { property: "og:description", content: "Modules are the smallest declared unit with their own purpose, health and relationships." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ModulesPage,
});

function ModulesPage() {
  return (
    <div className="space-y-6 pb-6">
      <SectionHeader eyebrow="Registry" title="Modules" />
      <div className="space-y-2">
        {MODULES.map((m) => (
          <HtcCard key={m.id} variant="quiet" className="p-3.5 space-y-2">
            <div className="flex items-center gap-2">
              <p className="text-[13.5px] font-semibold flex-1 truncate">{m.name}</p>
              <Chip>{m.lifecycle}</Chip>
            </div>
            <FieldValue field={m.purpose} />
            <HealthGrid profile={m.health} compact />
            <KV label="Relationships">
              <p className="text-[11px] text-muted-foreground">
                {relationsFor(m.id)
                  .map((r) => `${nodeLabel(r.from)} ${r.kind} ${nodeLabel(r.to)}`)
                  .join(" · ")}
              </p>
            </KV>
          </HtcCard>
        ))}
      </div>

      <section>
        <SectionHeader eyebrow="Not one ladder" title="Lifecycle models" />
        <div className="space-y-2">
          {LIFECYCLES.map((l) => (
            <HtcCard key={l.appliesTo} variant="quiet" className="p-3.5">
              <p className="text-[12.5px] font-semibold">{l.appliesTo}</p>
              <div className="mt-1.5 flex flex-wrap items-center gap-1">
                {l.states.map((s, i) => (
                  <span key={s} className="flex items-center gap-1">
                    <Chip>{s}</Chip>
                    {i < l.states.length - 1 && <span className="text-muted-foreground/50">→</span>}
                  </span>
                ))}
              </div>
              <p className="mt-1.5 text-[11px] text-muted-foreground italic">{l.note}</p>
            </HtcCard>
          ))}
        </div>
      </section>
    </div>
  );
}
