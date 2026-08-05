// Legacy entry point. The dashboard is no longer a competing home screen —
// it is the Hub lens of Atlas. Preserve the public URL with a redirect.
import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_app/dashboard")({
  beforeLoad: () => {
    throw redirect({ to: "/atlas/hub", search: {} });
  },
});
