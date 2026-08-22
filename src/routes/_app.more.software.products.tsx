// Software Hub — Product registry. A product is graph-shaped, not a tree.
import { createFileRoute } from "@tanstack/react-router";
import { HtcCard, SectionHeader } from "@/components/htc";
import { Chip, FieldValue, HealthGrid, KV } from "@/components/software/primitives";
import { PRODUCTS, QUESTIONS, nodeLabel, relationsFor } from "@/modules/software/registry";

export const Route = createFileRoute("/_app/more/software/products")({
  head: () => ({
    meta: [
      { title: "Software Products — Atlas" },
      { name: "description", content: "Software product registry: purpose, constituent repositories and modules, interfaces, risks and open questions." },
      { property: "og:title", content: "Software Products — Atlas" },
      { property: "og:description", content: "Products contain repositories; modules participate in many products. The relationship is a graph, not a tree." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ProductsPage,
});

function ProductsPage() {
  return (
    <div className="space-y-6 pb-6">
      <SectionHeader eyebrow="Registry" title="Products" />
      {PRODUCTS.map((p) => {
        const rels = relationsFor(p.id);
        const qs = QUESTIONS.filter((q) => p.openQuestionIds.includes(q.id));
        return (
          <HtcCard key={p.id} variant="glass" className="p-4 space-y-3">
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-semibold">{p.name}</p>
                <p className="text-[10px] font-mono text-muted-foreground">{p.id}</p>
              </div>
              <Chip>{p.lifecycle}</Chip>
            </div>

            <KV label="Purpose"><FieldValue field={p.purpose} /></KV>

            <div className="grid grid-cols-2 gap-3">
              <KV label="Repositories">
                <p className="text-[12px]">{p.repositoryIds.map(nodeLabel).join(" · ")}</p>
              </KV>
              <KV label="Modules">
                <p className="text-[12px]">
                  {p.moduleIds.length ? p.moduleIds.map(nodeLabel).join(" · ") : "None declared"}
                </p>
              </KV>
              <KV label="Interfaces">
                <p className="text-[12px]">{p.interfaces.join(" · ")}</p>
              </KV>
              <KV label="Environments">
                <p className="text-[12px]">{p.environments.map(nodeLabel).join(" · ")}</p>
              </KV>
              <KV label="Responsible party"><FieldValue field={p.responsibleParty} /></KV>
            </div>

            <KV label="Health"><HealthGrid profile={p.health} /></KV>

            <KV label="Risks">
              <ul className="space-y-0.5">
                {p.risks.map((r) => (
                  <li key={r} className="text-[11.5px] text-muted-foreground">— {r}</li>
                ))}
              </ul>
            </KV>

            <KV label="Declared relationships">
              <ul className="space-y-0.5">
                {rels.map((r, i) => (
                  <li key={i} className="text-[11.5px] text-muted-foreground">
                    {nodeLabel(r.from)} <span className="text-foreground/70">{r.kind}</span>{" "}
                    {nodeLabel(r.to)}
                  </li>
                ))}
              </ul>
            </KV>

            <KV label="Open questions">
              <ul className="space-y-0.5">
                {qs.length ? (
                  qs.map((q) => (
                    <li key={q.id} className="text-[11.5px] text-amber-400/90">— {q.question}</li>
                  ))
                ) : (
                  <li className="text-[11.5px] text-muted-foreground italic">None recorded.</li>
                )}
              </ul>
            </KV>
          </HtcCard>
        );
      })}
    </div>
  );
}
