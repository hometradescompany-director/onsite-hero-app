import { createFileRoute } from "@tanstack/react-router";
import { useAtlasContext } from "@/atlas/shell/AtlasContext";
import { AtlasWorldLauncher } from "@/components/cosmos/AtlasWorldLauncher";

export const Route = createFileRoute("/atlas/map")({
  head: () => ({
    meta: [
      { title: "Map — the spatial lens of Atlas" },
      {
        name: "description",
        content:
          "Navigate Atlas spatially: domains, consoles, modules and registries as real, live system objects with telemetry and audit trails.",
      },
      { property: "og:title", content: "Map — the spatial lens of Atlas" },
      { property: "og:description", content: "Every body on the map is a real Atlas object. Descend to reach it." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: MapLens,
});

function MapLens() {
  const { select } = useAtlasContext();
  return (
    <AtlasWorldLauncher
      onSelectEntity={(sel) => select(sel)}
    />
  );
}

