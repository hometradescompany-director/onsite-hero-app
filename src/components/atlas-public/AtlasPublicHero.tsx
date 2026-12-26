import { ClientOnly, Link } from "@tanstack/react-router";
import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowRight,
  Focus,
  MessageSquare,
  Orbit,
  RotateCcw,
  Route as RouteIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { TALK_TO_ALICE_PATH } from "@/modules/companions/registry/alice";
import { AtlasChamberFallback } from "./AtlasChamberFallback";
import {
  ATLAS_CORE,
  ATLAS_PUBLIC_NODES,
  getAtlasPublicNode,
  type AtlasPublicDestination,
  type AtlasPublicNodeId,
} from "./model";
import "./atlas-public.css";

const AtlasChamberScene = lazy(() => import("./AtlasChamberScene"));

export interface AtlasPublicHeroProps {
  primary: {
    to: "/login" | "/atlas" | "/portal";
    label: string;
  };
  loading: boolean;
  /** How the Talk to Alice button behaves for this visitor; "hidden" when they cannot reach it. */
  alice: "chat" | "sign-in" | "hidden";
}

function supportsWebGL() {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2") || canvas.getContext("webgl"));
  } catch {
    return false;
  }
}

function DestinationLink({ to, children }: { to: AtlasPublicDestination; children: React.ReactNode }) {
  if (to === "/atlas") return <Link to="/atlas">{children}</Link>;
  if (to === "/explore/tree") return <Link to="/explore/tree">{children}</Link>;
  if (to === "/more/software/provenance") return <Link to="/more/software/provenance">{children}</Link>;
  if (to === "/more/diamond") return <Link to="/more/diamond">{children}</Link>;
  if (to === "/more/software/observations") return <Link to="/more/software/observations">{children}</Link>;
  return <Link to="/more/software">{children}</Link>;
}

export function AtlasPublicHero({ primary, loading, alice }: AtlasPublicHeroProps) {
  const [selectedId, setSelectedId] = useState<AtlasPublicNodeId | null>(null);
  const [traceMode, setTraceMode] = useState(false);
  const [resetSignal, setResetSignal] = useState(0);
  const [sceneReady, setSceneReady] = useState(false);
  const [webGL, setWebGL] = useState<boolean | null>(null);
  const [reducedMotion, setReducedMotion] = useState(false);
  const selected = useMemo(() => getAtlasPublicNode(selectedId), [selectedId]);

  useEffect(() => {
    setWebGL(supportsWebGL());
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncMotion = () => setReducedMotion(query.matches);
    syncMotion();
    query.addEventListener("change", syncMotion);
    return () => query.removeEventListener("change", syncMotion);
  }, []);

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") resetView();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  });

  const selectNode = (id: AtlasPublicNodeId) => {
    setSelectedId(id);
    setTraceMode(id !== "atlas-core");
  };

  const resetView = () => {
    setSelectedId(null);
    setTraceMode(false);
    setResetSignal((value) => value + 1);
  };

  return (
    <section className="atlas-public-hero border-b border-border/60" aria-labelledby="atlas-public-title">
      <div className="atlas-public-hero__fallback" aria-hidden={webGL === true && sceneReady}>
        <AtlasChamberFallback selectedId={selectedId} onSelect={selectNode} />
      </div>

      <ClientOnly fallback={null}>
        {webGL && (
          <div className="atlas-public-hero__scene" aria-hidden="true">
            <Suspense fallback={null}>
              <AtlasChamberScene
                selectedId={selectedId}
                traceMode={traceMode}
                reducedMotion={reducedMotion}
                resetSignal={resetSignal}
                onSelect={selectNode}
                onReady={() => setSceneReady(true)}
              />
            </Suspense>
          </div>
        )}
      </ClientOnly>

      <div className="atlas-public-hero__content">
        <div className="atlas-public-hero__statement">
          <p className="font-mono text-[10px] font-medium uppercase tracking-[0.22em] text-primary">
            Atlas infrastructure / constitutional layer
          </p>
          <h1 id="atlas-public-title" className="atlas-public-hero__title mt-4 font-semibold">
            Continuity infrastructure for changing systems.
          </h1>
          <p className="mt-4 max-w-xl text-sm leading-6 text-muted-foreground sm:text-base sm:leading-7">
            Atlas governs identity, events, relationships and evidence while keeping authority,
            provenance and product truth boundaries explicit.
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            <Button asChild size="lg" className="group">
              <Link to={primary.to}>
                {loading ? "Loading…" : primary.label}
                <ArrowRight className="transition-transform group-hover:translate-x-0.5" aria-hidden />
              </Link>
            </Button>
            {alice === "hidden" ? null : (
              <Button asChild size="lg" variant="outline" data-testid="landing-talk-to-alice">
                {alice === "chat" ? (
                  <Link to="/atlas/holons" search={{ chat: "alice" }}>
                    <MessageSquare aria-hidden />
                    Talk to Alice
                  </Link>
                ) : (
                  <Link to="/login" search={{ next: TALK_TO_ALICE_PATH }}>
                    <MessageSquare aria-hidden />
                    Talk to Alice
                  </Link>
                )}
              </Button>
            )}
            <Button size="lg" variant="outline" onClick={() => selectNode("atlas-core")}>
              Inspect Atlas core
              <Focus aria-hidden />
            </Button>
            <Button asChild size="lg" variant="ghost">
              <a href="#architecture">
                Architecture
                <ArrowDown aria-hidden />
              </a>
            </Button>
          </div>
        </div>

        <div className="atlas-public-hero__controls" aria-label="Topology view controls">
          <Button
            type="button"
            variant={traceMode ? "secondary" : "outline"}
            size="sm"
            onClick={() => setTraceMode((active) => !active)}
            aria-pressed={traceMode}
            title="Highlight continuity paths"
          >
            <RouteIcon aria-hidden />
            Trace
          </Button>
          <Button type="button" variant="outline" size="icon" onClick={resetView} aria-label="Return to whole-system view" title="Reset view">
            <RotateCcw aria-hidden />
          </Button>
        </div>

        <div className="atlas-public-hero__modules" role="toolbar" aria-label="Inspect Atlas capabilities">
          <button
            type="button"
            className="atlas-public-node-button"
            data-selected={selectedId === "atlas-core"}
            onClick={() => selectNode("atlas-core")}
            aria-pressed={selectedId === "atlas-core"}
          >
            <ATLAS_CORE.icon className="h-4 w-4 shrink-0" aria-hidden />
            Atlas core
          </button>
          {ATLAS_PUBLIC_NODES.map((node) => {
            const Icon = node.icon;
            return (
              <button
                key={node.id}
                type="button"
                className="atlas-public-node-button"
                data-selected={selectedId === node.id}
                onClick={() => selectNode(node.id)}
                aria-pressed={selectedId === node.id}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden />
                {node.shortLabel}
              </button>
            );
          })}
        </div>

        <aside className="atlas-public-hero__panel" aria-live="polite" aria-label="Selected Atlas capability">
          {selected ? (
            <div className="p-5 sm:p-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="font-mono text-[9px] font-medium uppercase tracking-[0.2em] text-primary">{selected.eyebrow}</p>
                  <h2 className="mt-2 text-xl font-semibold leading-tight">{selected.label}</h2>
                </div>
                <span className="shrink-0 border border-border/80 bg-muted/20 px-2 py-1 font-mono text-[9px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
                  {selected.access}
                </span>
              </div>
              <p className="mt-4 text-sm leading-6 text-foreground/90">{selected.description}</p>
              <p className="mt-2 font-mono text-[11px] leading-5 text-muted-foreground">{selected.detail}</p>
              <Button asChild className="mt-5 w-full justify-between">
                <DestinationLink to={selected.to}>
                  {selected.action}
                  <ArrowRight aria-hidden />
                </DestinationLink>
              </Button>
            </div>
          ) : (
            <div className="flex min-h-40 items-center gap-4 p-5 sm:p-6">
              <span className="grid h-10 w-10 shrink-0 place-items-center border border-primary/40 text-primary">
                <Orbit className="h-5 w-5" aria-hidden />
              </span>
              <div>
                <p className="text-sm font-semibold">Living systems topology</p>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">
                  Select the Atlas core or a bounded capability. Drag to orbit, scroll or pinch to zoom, and reset to return.
                </p>
              </div>
            </div>
          )}
        </aside>
      </div>
    </section>
  );
}