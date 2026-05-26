import { ExternalLink, Smartphone, Globe, Package, Clock, Pin } from "lucide-react";
import { MOCK_SUPPLIERS, launchSupplier, POWERPASS_URLS } from "..";

export function PowerPassLaunchPanel() {
  const bunnings = MOCK_SUPPLIERS.find((s) => s.id === "sup-bunnings");
  if (!bunnings) return null;

  const openApp = () =>
    launchSupplier({ webUrl: POWERPASS_URLS.portal, appScheme: POWERPASS_URLS.appScheme });

  return (
    <section className="rounded-2xl border border-border bg-gradient-to-br from-primary/10 via-background to-background p-4 space-y-3 shadow-card">
      <div className="flex items-start gap-3">
        <div className="grid place-items-center h-12 w-12 rounded-xl bg-primary text-primary-foreground font-bold text-lg shadow-glow">
          {bunnings.logoInitials}
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-semibold leading-tight">Bunnings PowerPass</p>
          <p className="text-[11px] text-muted-foreground">
            {bunnings.tier} · {bunnings.accountNumber} · trade pricing live
          </p>
        </div>
        <span className="text-[10px] px-2 py-0.5 rounded-full border border-success/40 text-success bg-success/10">
          Linked
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          onClick={openApp}
          className="flex items-center justify-center gap-2 h-12 rounded-xl bg-primary text-primary-foreground font-semibold text-sm shadow-glow active:scale-[0.98] transition"
        >
          <Smartphone className="h-4 w-4" /> Open app
        </button>
        <a
          href={POWERPASS_URLS.portal}
          target="_blank"
          rel="noopener"
          className="flex items-center justify-center gap-2 h-12 rounded-xl border border-border bg-background font-semibold text-sm active:scale-[0.98] transition"
        >
          <Globe className="h-4 w-4" /> Web portal
        </a>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <a
          href={POWERPASS_URLS.orders}
          target="_blank"
          rel="noopener"
          className="flex items-center gap-2 h-10 px-3 rounded-lg border border-border bg-background/60 text-xs font-medium"
        >
          <Clock className="h-3.5 w-3.5 text-muted-foreground" /> Recent orders
        </a>
        <button className="flex items-center gap-2 h-10 px-3 rounded-lg border border-border bg-background/60 text-xs font-medium">
          <Package className="h-3.5 w-3.5 text-muted-foreground" /> Saved lists
        </button>
      </div>

      <div className="space-y-1.5 pt-1">
        <p className="text-[10px] uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
          <Pin className="h-3 w-3" /> Pinned supplier shortcuts
        </p>
        <div className="flex flex-wrap gap-1.5">
          {bunnings.shortcuts.map((s) => (
            <a
              key={s.id}
              href={s.url}
              target="_blank"
              rel="noopener"
              className="inline-flex items-center gap-1.5 text-[11px] px-2.5 py-1 rounded-full bg-muted hover:bg-accent border border-border text-foreground"
            >
              {s.label}
              <ExternalLink className="h-3 w-3 opacity-60" />
            </a>
          ))}
        </div>
      </div>

      {bunnings.savedProducts.filter((p) => p.pinned).length > 0 && (
        <div className="space-y-1.5">
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
            Pinned products
          </p>
          <div className="space-y-1">
            {bunnings.savedProducts
              .filter((p) => p.pinned)
              .map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between text-xs rounded-lg bg-background/60 border border-border px-3 py-2"
                >
                  <div className="min-w-0">
                    <p className="font-medium truncate">{p.name}</p>
                    <p className="text-[10px] text-muted-foreground">
                      {p.sku ? `SKU ${p.sku} · ` : ""}
                      {p.unit ?? ""}
                    </p>
                  </div>
                  {typeof p.estimatedPrice === "number" && (
                    <span className="text-[11px] font-mono text-muted-foreground">
                      ${p.estimatedPrice.toFixed(2)}
                    </span>
                  )}
                </div>
              ))}
          </div>
        </div>
      )}

      <p className="text-[10px] text-muted-foreground pt-1">
        Mobile app launch attempts the PowerPass deep link, then falls back to the web portal.
      </p>
    </section>
  );
}
