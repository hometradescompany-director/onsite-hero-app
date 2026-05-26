import { useMemo, useState } from "react";
import { Phone, Mail, ChevronRight, MapPin, Star } from "lucide-react";
import { MOCK_SUPPLIERS, launchSupplier } from "..";
import type { SupplierCategory, SupplierProfile } from "../types";

const CATEGORIES: (SupplierCategory | "All")[] = [
  "All",
  "Hardware",
  "Roofing",
  "Plumbing",
  "Timber",
  "Landscape",
  "Building Supplies",
];

export function SuppliersList() {
  const [filter, setFilter] = useState<(typeof CATEGORIES)[number]>("All");
  const [active, setActive] = useState<SupplierProfile | null>(null);

  const filtered = useMemo(
    () =>
      filter === "All"
        ? MOCK_SUPPLIERS
        : MOCK_SUPPLIERS.filter((s) => s.categories.includes(filter)),
    [filter],
  );

  return (
    <div className="space-y-3">
      <div className="-mx-1 overflow-x-auto no-scrollbar">
        <div className="flex gap-1.5 px-1 pb-1">
          {CATEGORIES.map((c) => (
            <button
              key={c}
              onClick={() => setFilter(c)}
              className={`shrink-0 px-3 h-8 rounded-full text-xs font-medium border transition-colors ${
                filter === c
                  ? "bg-primary text-primary-foreground border-transparent"
                  : "bg-background border-border text-muted-foreground"
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        {filtered.map((s) => (
          <button
            key={s.id}
            onClick={() => setActive(s)}
            className="w-full flex items-center gap-3 rounded-2xl border border-border bg-card p-3 text-left shadow-card active:scale-[0.99] transition"
          >
            <div className="grid place-items-center h-11 w-11 rounded-xl bg-muted text-foreground font-semibold">
              {s.logoInitials}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5">
                <p className="font-semibold truncate">{s.name}</p>
                {s.hasPowerPass && (
                  <Star className="h-3 w-3 text-warning fill-warning" />
                )}
              </div>
              <p className="text-[11px] text-muted-foreground truncate">
                {s.tier} · {s.categories.join(", ")}
              </p>
            </div>
            <ChevronRight className="h-4 w-4 text-muted-foreground" />
          </button>
        ))}
      </div>

      {active && <SupplierDrawer supplier={active} onClose={() => setActive(null)} />}
    </div>
  );
}

function SupplierDrawer({
  supplier,
  onClose,
}: {
  supplier: SupplierProfile;
  onClose: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-50 bg-background/70 backdrop-blur-sm flex items-end sm:items-center justify-center"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md max-h-[88vh] overflow-y-auto bg-card border border-border rounded-t-3xl sm:rounded-2xl shadow-2xl p-5 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3">
          <div className="grid place-items-center h-12 w-12 rounded-xl bg-primary/15 text-primary font-bold">
            {supplier.logoInitials}
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-semibold">{supplier.name}</p>
            <p className="text-[11px] text-muted-foreground">
              {supplier.tier}
              {supplier.accountNumber ? ` · ${supplier.accountNumber}` : ""}
            </p>
          </div>
        </div>

        {supplier.webPortalUrl && (
          <button
            onClick={() =>
              launchSupplier({
                webUrl: supplier.webPortalUrl,
                appScheme: supplier.mobileAppScheme,
              })
            }
            className="w-full h-11 rounded-xl bg-primary text-primary-foreground font-semibold text-sm"
          >
            Open supplier portal
          </button>
        )}

        {supplier.branches.length > 0 && (
          <div>
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1">
              Branches
            </p>
            <div className="space-y-1.5">
              {supplier.branches.map((b) => (
                <div
                  key={b.id}
                  className="rounded-lg border border-border p-2 text-xs flex items-start gap-2"
                >
                  <MapPin className="h-3 w-3 mt-0.5 text-muted-foreground" />
                  <div>
                    <p className="font-medium">{b.name}</p>
                    <p className="text-[11px] text-muted-foreground">{b.address}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {supplier.contacts.length > 0 && (
          <div>
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1">
              Sales reps
            </p>
            <div className="space-y-1.5">
              {supplier.contacts.map((c) => (
                <div
                  key={c.id}
                  className="rounded-lg border border-border p-2 text-xs space-y-0.5"
                >
                  <p className="font-medium">
                    {c.name}{" "}
                    <span className="text-muted-foreground font-normal">· {c.role}</span>
                  </p>
                  {c.phone && (
                    <a
                      href={`tel:${c.phone}`}
                      className="flex items-center gap-1.5 text-muted-foreground"
                    >
                      <Phone className="h-3 w-3" /> {c.phone}
                    </a>
                  )}
                  {c.email && (
                    <a
                      href={`mailto:${c.email}`}
                      className="flex items-center gap-1.5 text-muted-foreground"
                    >
                      <Mail className="h-3 w-3" /> {c.email}
                    </a>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {supplier.savedProducts.length > 0 && (
          <div>
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1">
              Saved products
            </p>
            <div className="space-y-1">
              {supplier.savedProducts.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between text-xs rounded-lg border border-border px-2.5 py-1.5"
                >
                  <span className="truncate">{p.name}</span>
                  {typeof p.estimatedPrice === "number" && (
                    <span className="text-muted-foreground font-mono text-[11px]">
                      ${p.estimatedPrice.toFixed(2)}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        <button
          onClick={onClose}
          className="w-full h-10 rounded-xl border border-border text-sm font-medium"
        >
          Close
        </button>
      </div>
    </div>
  );
}
