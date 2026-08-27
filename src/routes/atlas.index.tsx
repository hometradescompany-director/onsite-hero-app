// Atlas Home — the authenticated inside of Atlas.
//
// This is where Enter Atlas lands. It is domain-neutral: it carries no
// hub-local financial or work-item furniture. It represents Atlas itself and
// offers two views over the same model.
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { LayoutList, Orbit, RadioTower, RefreshCw } from "lucide-react";
import { sinceLabel, useLiveAtlasHome } from "@/atlas/home/live";
import {
  AtlasAttentionQueue,
  AtlasHomeLegend,
  AtlasOperationalView,
  AtlasSpatialView,
} from "@/components/atlas/home/AtlasHomeViews";
import { cn } from "@/lib/utils";


export const Route = createFileRoute("/atlas/")({
  head: () => ({
    meta: [
      { title: "Atlas Home — the living overview" },
      {
        name: "description",
        content:
          "Atlas Home: a domain-neutral overview of every registered hub, domain and building, in spatial or operational form.",
      },
      { property: "og:title", content: "Atlas Home — the living overview" },
      {
        property: "og:description",
        content: "Atlas is a place you can remain. Hubs are places you deliberately enter.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AtlasHome,
});

function AtlasHome() {
  const { view = "spatial" } = Route.useSearch();
  const model = useMemo(() => buildAtlasHome(), []);

  return (
    <div className="px-3 py-4 space-y-4" data-testid="atlas-home">
      <header className="space-y-2">
        <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Atlas</p>
        <h1 className="text-xl font-semibold tracking-tight">{model.root.label}</h1>
        <p className="text-[12px] text-muted-foreground leading-snug max-w-prose">{model.root.blurb}</p>
        <AtlasHomeLegend model={model} />
      </header>

      <div className="flex items-center gap-1 rounded-xl glass border border-border/60 p-1 w-fit">
        {(
          [
            { id: "spatial", label: "Spatial", icon: Orbit },
            { id: "operational", label: "Operational", icon: LayoutList },
          ] as const
        ).map((v) => {
          const Icon = v.icon;
          const active = view === v.id;
          return (
            <Link
              key={v.id}
              to="/atlas"
              search={(prev) => ({ ...prev, view: v.id })}
              replace
              data-testid={`atlas-view-${v.id}`}
              aria-current={active ? "true" : undefined}
              className={cn(
                "flex items-center gap-1.5 h-8 px-3 rounded-lg text-[11.5px] font-semibold transition",
                active
                  ? "gradient-primary text-primary-foreground shadow-glow"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              {v.label}
            </Link>
          );
        })}
      </div>

      <AtlasAttentionQueue model={model} view={view} />

      {view === "operational" ? (
        <AtlasOperationalView model={model} />
      ) : (
        <AtlasSpatialView model={model} />
      )}

      <p className="text-[10px] text-muted-foreground/70 leading-snug max-w-prose pt-2">
        Switching view changes representation only — the same objects, the same standing, the same
        authority. The Projection Tree remains a separate derived surface and is not promoted here.
      </p>
    </div>
  );
}
