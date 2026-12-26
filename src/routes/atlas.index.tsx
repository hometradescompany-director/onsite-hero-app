// Atlas Home — the authenticated inside of Atlas.
//
// This is where Enter Atlas lands. It is domain-neutral: it carries no
// hub-local financial or work-item furniture. It represents Atlas itself and
// offers two views over the same model.
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useAuth } from "@/features/auth/AuthProvider";
import { getAtlasHome } from "@/atlas/home/home.functions";
import {
  ATLAS_HOME_QUERY_POLICY,
  atlasHomeQueryKey,
  forgetOtherAtlasHomes,
  visibleAtlasHome,
} from "@/atlas/home/home-query";
import type { AtlasHomeModel } from "@/atlas/home/model";
import { LayoutList, Orbit, RadioTower, RefreshCw } from "lucide-react";
import { sinceLabel, useLiveAtlasHome } from "@/atlas/home/live";
import { OVERLAY_LIVENESS } from "@/atlas/home/observation";
import {
  overlayRepaintTelemetry,
  subscribeOverlayRepaints,
  type CategoryTelemetry,
} from "@/atlas/home/telemetry";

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

/**
 * Measured time from a source change on the observation channel to the frame
 * after the spatial overlays repaint, per overlay family. Nothing is shown for
 * a category until it has actually been measured in this session.
 */
function RepaintLatency() {
  const [rows, setRows] = useState<CategoryTelemetry[]>(() => overlayRepaintTelemetry());
  useEffect(() => subscribeOverlayRepaints(() => setRows(overlayRepaintTelemetry())), []);

  const measured = rows.filter((r) => r.count > 0);

  return (
    <div className="pt-2" data-testid="atlas-repaint-telemetry">
      <p className="font-semibold text-foreground/80">Source change to overlay repaint</p>
      {measured.length === 0 ? (
        <p className="text-muted-foreground/70">
          Nothing measured yet this session — no source has changed since you arrived.
        </p>
      ) : (
        <ul className="space-y-0.5 pt-0.5">
          {measured.map((r) => (
            <li
              key={r.category}
              data-testid={`atlas-repaint-${r.category}`}
              data-last-ms={r.lastMs ?? ""}
              data-count={r.count}
              className="flex flex-wrap items-baseline gap-x-2 leading-snug"
            >
              <span className="text-foreground/80">{r.label}</span>
              <span className="tabular-nums text-primary">{r.lastMs?.toFixed(1)} ms</span>
              <span className="tabular-nums text-muted-foreground/70">
                median {r.medianMs?.toFixed(1)} ms · worst {r.worstMs?.toFixed(1)} ms · {r.count}{" "}
                repaint{r.count === 1 ? "" : "s"}
                {r.cancelled > 0 ? ` · ${r.cancelled} no-op` : ""}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * Shows that the projection is being re-observed while the page is open, and
 * lets an operator force an observation. It reports observation times only —
 * it makes no claim about the health of what was observed.
 */
function ObservationPulse({
  observedAt,
  changedAt,
  revision,
  onRefresh,
}: {
  observedAt: number;
  changedAt: number | null;
  revision: number;
  onRefresh: () => void;
}) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div
      className="space-y-1 text-[10px] text-muted-foreground/80"
      data-testid="atlas-observation-pulse"
      data-revision={revision}
    >
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="inline-flex min-w-0 items-center gap-1.5">
          <RadioTower className="h-3 w-3 shrink-0 text-primary" aria-hidden="true" />
          <span aria-live="polite" className="min-w-0">
            Overlays re-observed {sinceLabel(observedAt, now)}
            {changedAt !== null
              ? ` · last change ${sinceLabel(changedAt, now)} (${revision})`
              : " · unchanged since you arrived"}
          </span>
        </span>
        <button
          type="button"
          onClick={onRefresh}
          data-testid="atlas-observe-now"
          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-border/60 px-2 py-0.5 font-semibold text-muted-foreground transition hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
        >
          <RefreshCw className="h-3 w-3" aria-hidden="true" />
          Observe now
        </button>
      </div>
      <details className="max-w-prose" data-testid="atlas-liveness">
        <summary className="cursor-pointer text-muted-foreground/70 hover:text-foreground">
          What updates by itself?
        </summary>
        <ul className="space-y-1 pt-1">
          {OVERLAY_LIVENESS.map((l) => (
            <li key={l.category} className="leading-snug">
              <span className="font-semibold text-foreground/80">{l.category}</span>{" "}
              <span
                className={cn(
                  "rounded border px-1 py-px text-[9px] uppercase tracking-[0.1em]",
                  l.liveness === "event-driven"
                    ? "border-primary/40 text-primary"
                    : "border-border/60 text-muted-foreground",
                )}
              >
                {l.liveness}
              </span>
              <span className="block text-muted-foreground/70">{l.explanation}</span>
            </li>
          ))}
        </ul>
        <RepaintLatency />
      </details>
    </div>
  );
}


function AtlasHome() {
  const { user, loading } = useAuth();
  const readHome = useServerFn(getAtlasHome);
  const queryClient = useQueryClient();
  const userId = user?.id;
  // Identity change or sign-out: cancel and drop any other account's projection.
  useEffect(() => {
    if (loading) return;
    forgetOtherAtlasHomes(queryClient, userId);
  }, [queryClient, userId, loading]);
  const query = useQuery({
    queryKey: atlasHomeQueryKey(userId),
    queryFn: () => readHome(),
    enabled: !loading && !!user,
    ...ATLAS_HOME_QUERY_POLICY,
  });
  if (loading || (user && query.isPending)) {
    return <p className="px-3 py-4 text-sm text-muted-foreground" role="status">Loading Atlas overview…</p>;
  }
  // Refusals hide cached data too. Never retain another account's projection.
  const declared = visibleAtlasHome(userId, query);
  if (!user || !declared) {
    return (
      <div className="px-3 py-4 space-y-2" role="alert">
        <p>The Atlas overview requires verified staff or researcher access.</p>
        <p className="text-sm text-muted-foreground">Your session or access could not be verified. No overview data is shown.</p>
        {user && <button className="text-sm underline" onClick={() => void query.refetch()}>Retry overview</button>}
      </div>
    );
  }
  return <AuthorizedAtlasHome key={user.id} declared={declared} reload={() => void query.refetch()} />;
}

function AuthorizedAtlasHome({ declared, reload }: { declared: AtlasHomeModel; reload: () => void }) {
  const { view = "spatial" } = Route.useSearch();
  const { model, observedAt, changedAt, revision } = useLiveAtlasHome(declared);

  return (
    <div className="px-3 py-4 space-y-4" data-testid="atlas-home">
      <header className="space-y-2">
        <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Atlas</p>
        <h1 className="text-xl font-semibold tracking-tight">{model.root.label}</h1>
        <p className="text-[12px] text-muted-foreground leading-snug max-w-prose">{model.root.blurb}</p>
        <AtlasHomeLegend model={model} />
        <ObservationPulse
          observedAt={observedAt}
          changedAt={changedAt}
          revision={revision}
          onRefresh={reload}
        />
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
