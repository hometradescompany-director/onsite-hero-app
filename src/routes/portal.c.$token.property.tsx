// Property tab — the interactive digital twin of the customer's home.
// Systems are represented as tappable nodes; tapping surfaces a detail card.
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Suspense } from "react";
import { MapPin, Building2 } from "lucide-react";
import { getCustomerPortal } from "@/modules/customer-portal/lib/portal.functions";
import { PropertySystemsMap } from "@/modules/customer-portal/components/PropertySystemsMap";
import { usePropertyHero } from "@/modules/customer-portal/hooks/usePropertyHero";

export const Route = createFileRoute("/portal/c/$token/property")({
  head: () => ({
    meta: [
      { title: "Your property — HTC Hub" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: () => (
    <Suspense fallback={<div className="text-sm text-muted-foreground py-12 text-center">Loading twin…</div>}>
      <PropertyPage />
    </Suspense>
  ),
});

function PropertyPage() {
  const { token } = Route.useParams();
  const load = useServerFn(getCustomerPortal);
  const home = useSuspenseQuery({
    queryKey: ["portal-customer", token],
    queryFn: () => load({ data: { token } }),
    staleTime: 30_000,
  }).data!;

  const primary = home.properties.find((p) => p.is_primary) ?? home.properties[0];
  const address = primary?.address_line1 ?? home.customer.address ?? "Your property";
  const meta = primary
    ? [primary.suburb, primary.state, primary.postcode].filter(Boolean).join(" ")
    : "";
  const fullAddress = primary
    ? [primary.address_line1, primary.suburb, primary.state, primary.postcode].filter(Boolean).join(", ")
    : home.customer.address;
  const { heroUrl } = usePropertyHero(fullAddress, "twin");


  return (
    <div className="space-y-4">
      <header className="flex items-start gap-3">
        <span className="h-10 w-10 rounded-xl glass-strong grid place-items-center text-[var(--primary)]">
          <Building2 className="h-5 w-5" />
        </span>
        <div className="flex-1 min-w-0">
          <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Digital twin</p>
          <h1 className="text-xl font-semibold truncate mt-0.5">{address}</h1>
          {meta && (
            <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1 truncate">
              <MapPin className="h-3 w-3 shrink-0" /> {meta}
            </p>
          )}
        </div>
      </header>

      <PropertySystemsMap heroUrl={heroUrl} />

      <section className="glass rounded-2xl p-4">
        <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">About your twin</p>
        <p className="text-xs text-muted-foreground mt-2 leading-relaxed">
          Tap any node to inspect a system. As we log inspections, repairs and renovations,
          the twin updates automatically — building a living record of your home.
        </p>
      </section>
    </div>
  );
}
