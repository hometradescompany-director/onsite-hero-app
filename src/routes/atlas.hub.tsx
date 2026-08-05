import { createFileRoute } from "@tanstack/react-router";
import { useAtlasContext } from "@/atlas/shell/AtlasContext";
import { HubConsole } from "@/modules/dashboard/components/HubConsole";

export const Route = createFileRoute("/atlas/hub")({
  head: () => ({
    meta: [
      { title: "Hub — the operational lens of Atlas" },
      {
        name: "description",
        content:
          "Live operations across Atlas: active work, schedule, alerts, cashflow and system activity, globally or for the selected entity.",
      },
      { property: "og:title", content: "Hub — the operational lens of Atlas" },
      { property: "og:description", content: "What is happening, what needs attention, what happens next." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: HubLens,
});

function HubLens() {
  const { selection } = useAtlasContext();
  return <HubConsole context={selection ? { ...selection, label: selection.label ?? selection.id } : null} />;
}
