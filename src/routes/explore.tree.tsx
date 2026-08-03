// Atlas — public projection tree demo.
// Projection only: every node here is derived at render time from the hub
// cores and manifests, so nothing behind the auth boundary is exposed. This
// route exists so the Tree lens can be explored interactively while signed out.
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { LogIn, Sprout, ArrowUpRight } from "lucide-react";
import { ProjectionTreeView } from "@/components/atlas/ProjectionTreeView";
import { HubIcon, hubAccentClass } from "@/components/atlas/HubSwitcher";
import { INDUSTRY_HUBS } from "@/atlas";
import { readDerivationShare } from "@/atlas/derivation-share";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/explore/tree")({
  // Share links carry hub + node + an encoded derivation payload. All optional:
  // the tree is a projection, so a bare visit still generates the same reality.
  validateSearch: (search: Record<string, unknown>): { hub?: string; node?: string; d?: string } => ({
    hub: typeof search.hub === "string" ? search.hub : undefined,
    node: typeof search.node === "string" ? search.node : undefined,
    d: typeof search.d === "string" ? search.d : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Projection Tree Demo — Atlas Hub Genesis" },
      {
        name: "description",
        content:
          "Explore how an Atlas hub core recursively generates domains, registries, systems and adjacent hubs — no sign-in required.",
      },
      { property: "og:title", content: "Projection Tree Demo — Atlas Hub Genesis" },
      {
        property: "og:description",
        content: "Interactive demo of the Atlas projection tree: derivation, search, filters and node details.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PublicTreeDemo,
});

function PublicTreeDemo() {
  const search = Route.useSearch();
  const shared = readDerivationShare(search);
  const sharedHub =
    shared && INDUSTRY_HUBS.some((h) => h.id === shared.hubId) ? shared.hubId : undefined;
  const [hubId, setHubId] = useState(sharedHub ?? INDUSTRY_HUBS[0].id);
  const focusNodeId = sharedHub === hubId ? shared?.nodeId ?? null : null;


  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto w-full max-w-5xl px-4 py-6 space-y-5">
        <header className="space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
                Demo mode · projection only
              </p>
              <h1 className="text-xl font-semibold leading-tight flex items-center gap-2">
                <Sprout className="h-5 w-5 text-primary" /> Projection Tree
              </h1>
              <p className="text-[12px] text-muted-foreground leading-snug mt-1">
                One Core, recursively generating domains, registries, systems and adjacent hubs.
                Everything is derived at render time — no account data is read here.
              </p>
            </div>
            <Link
              to="/login"
              search={{ next: "/more/hubs/genesis" }}
              className="shrink-0 flex items-center gap-1.5 rounded-xl border border-primary/40 bg-primary/10 px-3 py-2 text-[11.5px] font-semibold text-primary hover:bg-primary/20 transition"
            >
              <LogIn className="h-3.5 w-3.5" /> Sign in
            </Link>
          </div>

          <div className="rounded-xl border border-border/60 bg-card/40 backdrop-blur-sm px-3 py-2.5 flex items-start gap-2">
            <ArrowUpRight className="h-3.5 w-3.5 text-muted-foreground mt-0.5 shrink-0" />
            <p className="text-[11.5px] text-muted-foreground leading-snug">
              Sign in to open the full Hub Genesis console — candidates, incubation, nexuses,
              cores and frontiers alongside this lens.
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {INDUSTRY_HUBS.map((hub) => (
              <button
                key={hub.id}
                type="button"
                onClick={() => setHubId(hub.id)}
                className={cn(
                  "flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-semibold transition",
                  hubId === hub.id
                    ? cn("border-primary/40 bg-primary/10", hubAccentClass(hub.accent))
                    : "border-border/60 bg-card/40 text-muted-foreground hover:text-foreground",
                )}
              >
                <HubIcon hubId={hub.id} className="h-3.5 w-3.5" />
                {hub.name}
              </button>
            ))}
          </div>
        </header>

        <ProjectionTreeView hubId={hubId} focusNodeId={focusNodeId} />
      </div>
    </div>
  );
}
