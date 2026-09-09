// Eyes HUD console — promoted 2026-09-08 (receipt PROM-HUD-2026-09-08) to a
// rendered read-only interface with explicit device views. The AR glasses
// embodiment stays deferred (seed.wearable-hud-ar).
// Consumer only: all derivation lives in @/modules/eyes.
import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Glasses, Monitor, Smartphone } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { HtcCard } from "@/components/htc/HtcCard";
import { EyesHud } from "@/components/eyes/EyesHud";
import { promotionForSeed } from "@/modules/holonarchy/seeds/promotions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/more/eyes-hud")({
  component: EyesHudConsole,
  head: () => ({
    meta: [
      { title: "Eyes HUD — Atlas overlay console" },
      {
        name: "description",
        content:
          "A 2D heads-up console projecting context, provenance and next action from existing source systems. Desktop and mobile views; AR glasses coming soon.",
      },
      { property: "og:title", content: "Eyes HUD — Atlas overlay console" },
      {
        property: "og:description",
        content:
          "Desktop and mobile heads-up views over Eyes observations, with provenance and human-confirmed source handoff. AR glasses deferred.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

type DeviceView = "desktop" | "mobile" | "glasses";

const VIEWS: { id: DeviceView; label: string; icon: typeof Monitor; note: string }[] = [
  { id: "desktop", label: "Desktop", icon: Monitor, note: "Full panel · wide layout" },
  { id: "mobile", label: "Mobile", icon: Smartphone, note: "Compact glanceable band" },
  { id: "glasses", label: "AR glasses", icon: Glasses, note: "Coming soon · deferred" },
];

function EyesHudConsole() {
  const [view, setView] = useState<DeviceView>("desktop");
  const receipt = promotionForSeed("seed.wearable-hud");

  return (
    <div className="px-3 pb-8">
      <PageHeader
        title="Eyes HUD"
        subtitle="Heads-up overlay · read-only projection · source keeps the truth"
      />

      <HtcCard variant="quiet" className="mb-3 p-3">
        <p className="text-[11px] leading-relaxed text-muted-foreground">
          <span className="font-semibold text-foreground">Promoted interface.</span>{" "}
          {receipt
            ? `Authorised ${receipt.decidedAt} by ${receipt.decisionActor} (${receipt.id}) as a rendered read-only surface.`
            : "Rendered read-only surface."}{" "}
          Nothing here observes you, recognises anyone, or acts on its own. AR, cameras, anchors and
          glasses SDKs remain deferred.
        </p>
      </HtcCard>

      <div
        role="tablist"
        aria-label="Device view"
        className="mb-3 flex gap-2 overflow-x-auto pb-1"
      >
        {VIEWS.map((v) => {
          const Icon = v.icon;
          const active = view === v.id;
          return (
            <button
              key={v.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setView(v.id)}
              className={cn(
                "flex shrink-0 items-center gap-2 rounded-xl border px-3 py-2 text-left transition",
                active
                  ? "border-primary/40 bg-primary/10 text-foreground"
                  : "border-border bg-muted/20 text-muted-foreground hover:text-foreground",
              )}
            >
              <Icon className="h-4 w-4" />
              <span className="leading-tight">
                <span className="block text-[12px] font-semibold">{v.label}</span>
                <span className="block text-[10px] opacity-80">{v.note}</span>
              </span>
            </button>
          );
        })}
      </div>

      {view === "desktop" && (
        <div className="mx-auto w-full max-w-4xl">
          <EyesHud key="desktop" defaultDensity="full" persistDensity={false} />
        </div>
      )}

      {view === "mobile" && (
        <div className="mx-auto w-full max-w-[402px] rounded-3xl border border-border bg-background/60 p-2">
          <EyesHud key="mobile" defaultDensity="compact" persistDensity={false} />
        </div>
      )}

      {view === "glasses" && (
        <HtcCard variant="glass" className="p-4">
          <div className="flex items-start gap-3">
            <Glasses className="mt-0.5 h-5 w-5 text-muted-foreground" />
            <div>
              <p className="text-[13px] font-semibold text-foreground">
                AR glasses — coming soon (deferred)
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                No spatial rendering, anchors, cameras or glasses SDK exists at this head, and none
                is authorised. Any future embodiment stays display-only: no recognition, no
                tracking, no hidden capture, no autonomous action.
              </p>
              <p className="mt-2 font-mono text-[10px] uppercase tracking-wide text-muted-foreground">
                seed.wearable-hud-ar · standing: deferred · runtime: none
              </p>
            </div>
          </div>
        </HtcCard>
      )}
    </div>
  );
}
