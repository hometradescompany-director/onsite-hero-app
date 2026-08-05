// Cosmos is no longer a page buried under More — it is the Map lens of Atlas.
// Preserve the old URL with a redirect.
import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_app/more/cosmos")({
  beforeLoad: () => {
    throw redirect({ to: "/atlas/map", search: {} });
  },
});
