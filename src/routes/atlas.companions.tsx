import { createFileRoute, Link } from "@tanstack/react-router";
import { Sparkles, Puzzle } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { useAtlasContext } from "@/atlas/shell/AtlasContext";
import {
  companionsAdapter,
  MYTHIC_INTEGRATION_REQUIREMENTS,
} from "@/modules/companions/integration";

export const Route = createFileRoute("/atlas/companions")({
  head: () => ({
    meta: [
      { title: "Companions — the interpretive lens of Atlas" },
      {
        name: "description",
        content: "The Mythic philosopher framework as it accompanies, advises and challenges within Atlas.",
      },
      { property: "og:title", content: "Companions — the interpretive lens of Atlas" },
      { property: "og:description", content: "How Atlas interprets, advises and accompanies." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: CompanionsLens,
});

function CompanionsLens() {
  const { selection } = useAtlasContext();
  const connected = companionsAdapter !== null;

  return (
    <div>
      <PageHeader
        title="Companions"
        subtitle="The interpretive lens · how Atlas advises, challenges and accompanies"
      />

      <div className="px-4 pt-3 pb-10 space-y-4">
        <div className="glass rounded-2xl p-5 space-y-3">
          <span className="grid place-items-center h-10 w-10 rounded-xl bg-primary/10 text-primary">
            <Sparkles className="h-5 w-5" />
          </span>
          <h2 className="text-base font-semibold">Companions are being integrated</h2>
          <p className="text-[13px] text-muted-foreground leading-snug">
            The Mythic philosopher framework lives in its own project. Atlas holds the lens,
            the shared context contract and the navigation seat for it — but it will not
            counterfeit philosophers, portraits or conversations while the real registry is
            elsewhere.
          </p>
          {selection && (
            <p className="text-[12px] text-muted-foreground">
              Active Atlas context ready to hand over:{" "}
              <span className="text-foreground font-semibold">
                {selection.label ?? selection.id}
              </span>{" "}
              ({selection.kind})
            </p>
          )}
          <div className="flex gap-2 pt-1">
            <Link
              to="/atlas/map"
              search={(prev: Record<string, unknown>) => prev}
              className="rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold hover:bg-muted"
            >
              Back to Map
            </Link>
            <Link
              to="/atlas/hub"
              search={(prev: Record<string, unknown>) => prev}
              className="rounded-xl gradient-primary px-3 py-2 text-xs font-semibold text-primary-foreground shadow-glow"
            >
              Back to Hub
            </Link>
          </div>
        </div>

        {import.meta.env.DEV && (
          <div className="surface rounded-2xl border border-dashed border-border p-4 space-y-2">
            <p className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
              <Puzzle className="h-3.5 w-3.5" /> Integration diagnostics · development only
            </p>
            <p className="text-[12px] text-muted-foreground">
              Adapter registered: <span className="font-semibold text-foreground">{connected ? "yes" : "no"}</span>
            </p>
            <p className="text-[12px] text-muted-foreground">Required from the Mythic project:</p>
            <ul className="list-disc pl-5 space-y-1 text-[12px] text-muted-foreground">
              {MYTHIC_INTEGRATION_REQUIREMENTS.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
