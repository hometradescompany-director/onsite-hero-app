// Portal landing — no active token.
// v1 uses opaque share-link tokens (`/portal/c/:token`); there is no
// self-service portal home. The legacy signed-in redirect was removed
// alongside the legacy `/portal/$customerId` tree in Sprint C.
import { createFileRoute } from "@tanstack/react-router";
import { ShieldCheck } from "lucide-react";

export const Route = createFileRoute("/portal/")({
  head: () => ({
    meta: [
      { title: "Customer portal — Home Trades Co" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: PortalLanding,
});

function PortalLanding() {
  return (
    <div className="min-h-screen portal-theme grid place-items-center px-6">
      <div className="max-w-sm text-center space-y-4">
        <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-primary/10 text-primary">
          <ShieldCheck className="h-6 w-6" />
        </div>
        <h1 className="text-xl font-semibold">Your portal is by invitation</h1>
        <p className="text-sm text-muted-foreground">
          Your tradesperson will send you a private link. Open it on any device — no login required.
        </p>
      </div>
    </div>
  );
}
