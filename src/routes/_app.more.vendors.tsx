import { createFileRoute, redirect } from "@tanstack/react-router";

// Consolidated into Supplier Hub (Operations pillar).
// The legacy /more/vendors route now redirects to the Suppliers tab of
// /more/supplier-hub, which owns supplier profiles, wishlists, procurement
// and comms in a single module.
export const Route = createFileRoute("/_app/more/vendors")({
  beforeLoad: () => {
    throw redirect({ to: "/more/supplier-hub" });
  },
});
