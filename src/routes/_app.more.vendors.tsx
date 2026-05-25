import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { PageHeader } from "@/components/PageHeader";
import { MOCK_VENDORS, MOCK_WISHLIST, type WishlistStatus } from "@/modules/vendors";
import { Mail, Phone, MapPin, Package, ListChecks } from "lucide-react";

export const Route = createFileRoute("/_app/more/vendors")({
  component: VendorsPage,
});

const wishlistTone: Record<WishlistStatus, string> = {
  Idea: "bg-muted text-muted-foreground border-border",
  "Needed Soon": "bg-warning/15 text-warning border-warning/30",
  "Ready to Buy": "bg-info/15 text-info border-info/30",
  Purchased: "bg-success/15 text-success border-success/30",
};

function VendorsPage() {
  const [tab, setTab] = useState<"vendors" | "wishlist">("vendors");
  const vendorById = useMemo(
    () => Object.fromEntries(MOCK_VENDORS.map((v) => [v.id, v])),
    [],
  );

  return (
    <div>
      <PageHeader title="Vendors" subtitle="Procurement · scaffold" back="/more" />
      <div className="px-4 pt-3 pb-6 space-y-4">
        <div className="flex gap-1.5">
          {(["vendors", "wishlist"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`flex-1 px-3 py-2 rounded-xl text-sm font-medium border transition-colors capitalize ${
                tab === t
                  ? "bg-primary text-primary-foreground border-transparent"
                  : "bg-background border-border text-muted-foreground"
              }`}
            >
              {t === "vendors" ? (
                <span className="inline-flex items-center gap-1.5">
                  <Package className="h-3.5 w-3.5" /> Vendors
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5">
                  <ListChecks className="h-3.5 w-3.5" /> Wishlist
                </span>
              )}
            </button>
          ))}
        </div>

        {tab === "vendors" ? (
          <div className="space-y-3">
            {MOCK_VENDORS.map((v) => (
              <article
                key={v.id}
                className="surface rounded-2xl border border-border p-4 shadow-card space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-semibold">{v.supplierName}</h3>
                    <p className="text-[11px] text-muted-foreground">
                      {v.category} {v.branch ? `· ${v.branch}` : ""}
                    </p>
                  </div>
                  {v.tradeAccountNumber && (
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-muted text-muted-foreground">
                      {v.tradeAccountNumber}
                    </span>
                  )}
                </div>

                {v.salesRepName && (
                  <div className="text-xs space-y-1 pt-1 border-t border-border/60">
                    <p className="font-medium">{v.salesRepName}</p>
                    {v.salesRepEmail && (
                      <p className="flex items-center gap-1.5 text-muted-foreground">
                        <Mail className="h-3 w-3" /> {v.salesRepEmail}
                      </p>
                    )}
                    {v.salesRepPhone && (
                      <p className="flex items-center gap-1.5 text-muted-foreground">
                        <Phone className="h-3 w-3" /> {v.salesRepPhone}
                      </p>
                    )}
                  </div>
                )}

                {v.preferredMaterials.length > 0 && (
                  <div className="pt-1">
                    <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1">
                      Preferred materials
                    </p>
                    <div className="flex flex-wrap gap-1">
                      {v.preferredMaterials.map((m) => (
                        <span
                          key={m}
                          className="text-[10px] px-1.5 py-0.5 rounded bg-primary/10 text-primary"
                        >
                          {m}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {(v.deliveryNotes || v.pricingNotes) && (
                  <div className="text-[11px] text-muted-foreground space-y-0.5 pt-1">
                    {v.deliveryNotes && (
                      <p className="flex gap-1.5">
                        <MapPin className="h-3 w-3 mt-0.5 shrink-0" />
                        {v.deliveryNotes}
                      </p>
                    )}
                    {v.pricingNotes && <p className="italic">{v.pricingNotes}</p>}
                  </div>
                )}
              </article>
            ))}
          </div>
        ) : (
          <div className="space-y-2">
            {MOCK_WISHLIST.map((w) => (
              <article
                key={w.id}
                className="surface rounded-xl border border-border p-3 flex items-start justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="font-medium text-sm truncate">{w.name}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {w.category}
                    {w.vendorId && vendorById[w.vendorId]
                      ? ` · ${vendorById[w.vendorId].supplierName}`
                      : ""}
                    {w.estimatedPrice ? ` · ~$${w.estimatedPrice}` : ""}
                  </p>
                  {w.notes && (
                    <p className="text-[11px] text-muted-foreground mt-1 italic">{w.notes}</p>
                  )}
                </div>
                <div className="flex flex-col items-end gap-1 shrink-0">
                  <span
                    className={`text-[10px] px-2 py-0.5 rounded-full border ${wishlistTone[w.status]}`}
                  >
                    {w.status}
                  </span>
                  <span className="text-[10px] text-muted-foreground">{w.priority}</span>
                </div>
              </article>
            ))}
            <p className="text-[11px] text-muted-foreground text-center pt-2">
              Scaffold only · add / edit actions land in a later pass.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
