// Hero band for the customer-facing quote portal.
// Extracted from portal.quote.$publicToken.tsx to keep the route lean.
import { HtcCard } from "@/components/htc";
import { Shield, MapPin, Lock } from "lucide-react";
import type { PortalQuotePayload } from "@/modules/customer-portal/lib/quote-portal.functions";

export function QuotePortalHero({ payload, locked }: { payload: PortalQuotePayload; locked: boolean }) {
  return (
    <div className="relative border-b border-border bg-gradient-to-b from-primary/10 via-background to-background">
      <div className="max-w-5xl mx-auto px-5 pt-12 pb-8">
        <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.18em] text-muted-foreground mb-3">
          <Shield className="h-3.5 w-3.5" /> Secure quote portal
        </div>
        <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight">{payload.quote.title}</h1>
        <p className="text-sm text-muted-foreground mt-1">Quote {payload.quote.number}</p>

        <div className="mt-6 grid sm:grid-cols-2 gap-3">
          {payload.customer && (
            <HtcCard variant="glass" className="p-4">
              <p className="text-[10px] uppercase tracking-widest text-muted-foreground">Prepared for</p>
              <p className="text-sm font-semibold mt-1">{payload.customer.name}</p>
              {payload.customer.address && (
                <p className="text-xs text-muted-foreground mt-0.5">{payload.customer.address}</p>
              )}
            </HtcCard>
          )}
          {payload.property && (
            <HtcCard variant="glass" className="p-4">
              <p className="text-[10px] uppercase tracking-widest text-muted-foreground flex items-center gap-1">
                <MapPin className="h-3 w-3" /> Property
              </p>
              <p className="text-sm font-semibold mt-1">{payload.property.address_line1}</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                {[payload.property.suburb, payload.property.state, payload.property.postcode].filter(Boolean).join(" ")}
              </p>
            </HtcCard>
          )}
        </div>

        {locked && (
          <div className="mt-6 rounded-xl border border-border bg-secondary/40 p-4 flex items-center gap-3">
            <Lock className="h-5 w-5 text-muted-foreground" />
            <div>
              <p className="text-sm font-semibold capitalize">Quote {payload.quote.status}</p>
              <p className="text-xs text-muted-foreground">
                This quote is locked. Contact us for a revision.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
