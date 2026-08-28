// HomeFlow ⇄ Atlas remote sync settings console.
// Consumer-side view only: derivation lives in @/modules/homeflow-sync.
import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/PageHeader";
import { HtcCard } from "@/components/htc/HtcCard";
import { HomeflowSyncPanel } from "@/components/homeflow/HomeflowSyncPanel";

export const Route = createFileRoute("/_app/more/homeflow-sync")({
  component: HomeflowSyncConsole,
  head: () => ({
    meta: [
      { title: "HomeFlow sync — Atlas boundary settings" },
      {
        name: "description",
        content:
          "Remote sync status, boundary conformance result, adapter negotiation mode, offline fallback and drift alerts for the HomeFlow ⇄ Atlas v1 integration.",
      },
      { property: "og:title", content: "HomeFlow sync — Atlas boundary settings" },
      {
        property: "og:description",
        content:
          "Whether Atlas remote sync is enabled, the last boundary test result, and the detected adapter compatibility path.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

function HomeflowSyncConsole() {
  return (
    <div className="px-3 pb-8">
      <PageHeader
        title="HomeFlow sync"
        subtitle="Atlas v1 boundary · conformance-gated · consumer-side compatibility"
      />
      <HtcCard variant="quiet" className="mb-3 p-3">
        <p className="text-[11px] leading-relaxed text-muted-foreground">
          <span className="font-semibold text-foreground">Consumer side only.</span> Nothing on this
          page changes an Atlas v1 contract, issues or rotates a capability token, or rewrites an
          Atlas response. Remote sync stays off until the pinned boundary conformance suite passes.
        </p>
      </HtcCard>
      <HomeflowSyncPanel />
    </div>
  );
}
