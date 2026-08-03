// Home control centre — the first thing customers see.
// Layered stack: hero stage · health ring + next actions · timeline preview.
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Suspense, useEffect, useMemo } from "react";
import { AlertCircle, ArrowRight, Calendar, CheckCircle2, FileText, Receipt } from "lucide-react";
import {
  getCustomerPortal,
  getCustomerPortalInvoices,
  getCustomerPortalQuotes,
  recordCustomerPortalView,
} from "@/modules/customer-portal/lib/portal.functions";
import { PortalHeroStage } from "@/modules/customer-portal/components/PortalHeroStage";
import { PropertyHealthRing } from "@/modules/customer-portal/components/PropertyHealthRing";
import { usePropertyHero } from "@/modules/customer-portal/hooks/usePropertyHero";

export const Route = createFileRoute("/portal/c/$token/")({
  head: () => ({ meta: [{ name: "robots", content: "noindex, nofollow" }] }),
  component: () => (
    <Suspense fallback={<div className="text-sm text-muted-foreground py-12 text-center">Loading control centre…</div>}>
      <PortalHome />
    </Suspense>
  ),
});

const fmtMoney = (n: number | null | undefined) =>
  typeof n === "number"
    ? new Intl.NumberFormat("en-AU", { style: "currency", currency: "AUD", maximumFractionDigits: 0 }).format(n)
    : "—";

function PortalHome() {
  const { token } = Route.useParams();
  const loadHome = useServerFn(getCustomerPortal);
  const loadQuotes = useServerFn(getCustomerPortalQuotes);
  const loadInvoices = useServerFn(getCustomerPortalInvoices);
  const recordView = useServerFn(recordCustomerPortalView);

  useEffect(() => { recordView({ data: { token } }).catch(() => {}); }, [token, recordView]);

  const home = useSuspenseQuery({
    queryKey: ["portal-customer", token],
    queryFn: () => loadHome({ data: { token } }),
    staleTime: 30_000,
  }).data!;
  const quotes = useSuspenseQuery({
    queryKey: ["portal-quotes", token],
    queryFn: () => loadQuotes({ data: { token } }),
    staleTime: 30_000,
  }).data ?? [];
  const invoices = useSuspenseQuery({
    queryKey: ["portal-invoices", token],
    queryFn: () => loadInvoices({ data: { token } }),
    staleTime: 30_000,
  }).data ?? [];

  const owing = invoices.reduce((a, i) => a + Math.max(0, Number(i.balance_due ?? i.total ?? 0)), 0);
  const pendingQuote = quotes.find((q) => q.status === "sent" || q.status === "viewed");
  const overdueInvoice = invoices.find((i) => i.balance_due && Number(i.balance_due) > 0);

  // Rough health derivation — replace with server-computed once modelled.
  const score = useMemo(() => {
    let s = 92;
    if (pendingQuote) s -= 6;
    if (overdueInvoice) s -= 14;
    if (home.counts.jobs > 3) s -= 4;
    return Math.max(35, s);
  }, [pendingQuote, overdueInvoice, home.counts.jobs]);

  const first = home.customer.name.split(" ")[0] ?? home.customer.name;
  const address = home.customer.address ?? home.properties[0]?.address_line1 ?? null;

  const actions: Array<{ icon: any; tone: string; label: string; sub: string; to: string }> = [];
  if (pendingQuote?.public_token) {
    actions.push({
      icon: FileText, tone: "text-[var(--primary)]",
      label: "Review your quote",
      sub: `${pendingQuote.title} · ${fmtMoney(Number(pendingQuote.total))}`,
      to: `/portal/quote/${pendingQuote.public_token}`,
    });
  }
  if (owing > 0) {
    actions.push({
      icon: Receipt, tone: "text-[var(--warning)]",
      label: `${fmtMoney(owing)} outstanding`,
      sub: `${invoices.filter((i) => Number(i.balance_due ?? 0) > 0).length} invoice${invoices.length === 1 ? "" : "s"} awaiting payment`,
      to: `/portal/c/${token}/invoices`,
    });
  }
  if (home.counts.jobs > 0 && actions.length < 3) {
    actions.push({
      icon: Calendar, tone: "text-[var(--success)]",
      label: "Track your projects",
      sub: `${home.counts.jobs} on record · latest updates inside`,
      to: `/portal/c/${token}/jobs`,
    });
  }

  // Street View hero — falls back to the branded silhouette when unavailable.
  const primaryProperty = home.properties.find((p) => p.is_primary) ?? home.properties[0];
  const fullAddress = primaryProperty
    ? [primaryProperty.address_line1, primaryProperty.suburb, primaryProperty.state, primaryProperty.postcode]
        .filter(Boolean).join(", ")
    : home.customer.address;
  const { heroUrl } = usePropertyHero(fullAddress, "hero");

  return (
    <div className="space-y-4">
      <PortalHeroStage firstName={first} addressLine={address} heroUrl={heroUrl}>
        <div className="flex items-end justify-between gap-3 pt-6">
          <div className="text-[11px] text-muted-foreground uppercase tracking-[0.18em]">
            Property snapshot
          </div>
          <Link
            to="/portal/c/$token/property"
            params={{ token } as any}
            className="text-[11px] uppercase tracking-widest text-signal inline-flex items-center gap-1 glass px-2.5 py-1 rounded-full"
          >
            Open twin <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
      </PortalHeroStage>

      {/* Health + counts */}
      <section className="glass-strong rounded-3xl p-4 grid grid-cols-[auto_1fr] gap-4 items-center">
        <PropertyHealthRing score={score} />
        <div className="min-w-0">
          <p className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Property health index</p>
          <p className="text-sm font-semibold mt-1">Everything is holding well.</p>
          <div className="grid grid-cols-3 gap-2 mt-3">
            <Stat label="Projects" value={home.counts.jobs} />
            <Stat label="Quotes" value={home.counts.quotes} />
            <Stat label="Invoices" value={home.counts.invoices} />
          </div>
        </div>
      </section>

      {/* Priority actions */}
      <section>
        <SectionEyebrow title="Next actions" hint={actions.length === 0 ? "You're all clear" : `${actions.length} to review`} />
        {actions.length === 0 ? (
          <div className="glass rounded-2xl p-5 flex items-center gap-3">
            <CheckCircle2 className="h-5 w-5 text-[var(--success)]" />
            <div>
              <p className="text-sm font-semibold">Nothing needs you right now.</p>
              <p className="text-xs text-muted-foreground">We'll ping you the moment something changes.</p>
            </div>
          </div>
        ) : (
          <ul className="space-y-2">
            {actions.map((a) => (
              <li key={a.label}>
                <Link
                  to={a.to as any}
                  params={{ token } as any}
                  className="glass-strong rounded-2xl p-4 flex items-center gap-3 active:scale-[0.99] transition-transform"
                >
                  <span className={`h-10 w-10 rounded-xl glass grid place-items-center ${a.tone}`}>
                    <a.icon className="h-5 w-5" />
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold truncate">{a.label}</p>
                    <p className="text-xs text-muted-foreground truncate">{a.sub}</p>
                  </div>
                  <ArrowRight className="h-4 w-4 text-muted-foreground" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Timeline preview stub — will pull from system_events next pass */}
      <section>
        <SectionEyebrow title="Recent activity" />
        <div className="glass rounded-2xl divide-y divide-[color-mix(in_oklab,var(--border)_50%,transparent)]">
          {invoices.slice(0, 2).map((i) => (
            <TimelineRow
              key={i.id}
              icon={Receipt}
              title={`Invoice ${i.number ?? ""}`.trim()}
              sub={`${i.status} · ${fmtMoney(Number(i.total))}`}
              tone="text-signal"
            />
          ))}
          {quotes.slice(0, 2).map((q) => (
            <TimelineRow
              key={q.id}
              icon={FileText}
              title={q.title}
              sub={`${q.status} · quote ${q.number ?? ""}`.trim()}
              tone="text-signal"
            />
          ))}
          {invoices.length === 0 && quotes.length === 0 && (
            <div className="p-5 text-center text-xs text-muted-foreground flex items-center justify-center gap-2">
              <AlertCircle className="h-4 w-4" /> Nothing to show yet.
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="glass rounded-xl px-3 py-2">
      <p className="text-lg font-bold tabular-nums leading-none">{value}</p>
      <p className="text-[10px] uppercase tracking-widest text-muted-foreground mt-1">{label}</p>
    </div>
  );
}

function SectionEyebrow({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="flex items-baseline justify-between mb-2 px-1">
      <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">{title}</p>
      {hint && <p className="text-[10px] text-muted-foreground">{hint}</p>}
    </div>
  );
}

function TimelineRow({ icon: Icon, title, sub, tone }: { icon: any; title: string; sub: string; tone?: string }) {
  return (
    <div className="p-4 flex items-center gap-3">
      <span className={`h-8 w-8 rounded-lg glass grid place-items-center ${tone ?? "text-muted-foreground"}`}>
        <Icon className="h-4 w-4" />
      </span>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium truncate">{title || "—"}</p>
        <p className="text-[11px] text-muted-foreground truncate">{sub}</p>
      </div>
    </div>
  );
}
