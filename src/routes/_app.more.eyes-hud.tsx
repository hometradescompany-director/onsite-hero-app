// Eyes HUD console — deferred/provisional wearable target rendered as a 2D console.
// Consumer only: all derivation lives in @/modules/eyes.
import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/PageHeader";
import { HtcCard } from "@/components/htc/HtcCard";
import { EyesHud } from "@/components/eyes/EyesHud";

export const Route = createFileRoute("/_app/more/eyes-hud")({
  component: EyesHudConsole,
  head: () => ({
    meta: [
      { title: "Eyes HUD — Atlas overlay console" },
      {
        name: "description",
        content:
          "A 2D heads-up console projecting context, provenance and next action from existing source systems. Read-only overlay; canonical data stays in the source.",
      },
      { property: "og:title", content: "Eyes HUD — Atlas overlay console" },
      {
        property: "og:description",
        content:
          "Compact and full heads-up views over Eyes observations, with provenance and human-confirmed source handoff.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

function EyesHudConsole() {
  return (
    <div className="px-3 pb-8">
      <PageHeader
        title="Eyes HUD"
        subtitle="Heads-up overlay · read-only projection · source keeps the truth"
      />
      <HtcCard variant="quiet" className="mb-3 p-3">
        <p className="text-[11px] leading-relaxed text-muted-foreground">
          <span className="font-semibold text-foreground">Deferred / provisional.</span> This is the
          near-term wearable target only: a flat console that reflows between a compact glanceable
          band and a full panel. Spatial rendering, anchors, cameras and glasses SDKs are explicitly
          deferred. Nothing here observes you, recognises anyone, or acts on its own.
        </p>
      </HtcCard>
      <EyesHud />
    </div>
  );
}
