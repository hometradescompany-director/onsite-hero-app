import { createFileRoute, Link, Outlet, useRouterState } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Suspense } from "react";
import { Home, Hammer, FileText, Receipt, Image as ImageIcon, ShieldCheck } from "lucide-react";
import { getCustomerPortal } from "@/modules/customer-portal/lib/portal.functions";

export const Route = createFileRoute("/portal/c/$token")({
  head: () => ({
    meta: [
      { title: "Your portal — Home Trades Co" },
      { name: "robots", content: "noindex, nofollow" },
      { name: "description", content: "Private customer portal" },
    ],
  }),
  component: PortalLayout,
});

type Tab = { to: string; label: string; icon: any; end?: boolean };
const tabs: Tab[] = [
  { to: "/portal/c/$token", label: "Home", icon: Home, end: true },
  { to: "/portal/c/$token/jobs", label: "Jobs", icon: Hammer },
  { to: "/portal/c/$token/quotes", label: "Quotes", icon: FileText },
  { to: "/portal/c/$token/invoices", label: "Bills", icon: Receipt },
  { to: "/portal/c/$token/photos", label: "Photos", icon: ImageIcon },
  { to: "/portal/c/$token/documents", label: "Docs", icon: ShieldCheck },
];

function PortalLayout() {
  return (
    <Suspense fallback={<Loading />}>
      <PortalShell />
    </Suspense>
  );
}

function Loading() {
  return (
    <div className="portal-theme min-h-screen grid place-items-center text-sm text-muted-foreground">
      Loading your portal…
    </div>
  );
}

function PortalShell() {
  const { token } = Route.useParams();
  const load = useServerFn(getCustomerPortal);
  const { data } = useSuspenseQuery({
    queryKey: ["portal-customer", token],
    queryFn: () => load({ data: { token } }),
    staleTime: 30_000,
  });
  const path = useRouterState({ select: (s) => s.location.pathname });
  const base = `/portal/c/${token}`;

  if (!data) return <NotFoundPortal />;

  const first = data.customer.name.split(" ")[0] ?? data.customer.name;
  const initials = data.customer.name.split(" ").map((n) => n[0]).slice(0, 2).join("");

  return (
    <div className="portal-theme">
      <header className="px-5 pt-6 pb-4 border-b border-border bg-[var(--surface)]">
        <div className="max-w-2xl mx-auto flex items-center justify-between">
          <div>
            <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Home Trades Co</p>
            <h1 className="text-xl font-semibold mt-0.5">Hi {first} 👋</h1>
            {data.customer.address && (
              <p className="text-xs text-muted-foreground mt-0.5">{data.customer.address}</p>
            )}
          </div>
          <div className="h-11 w-11 rounded-full gradient-primary text-primary-foreground grid place-items-center font-semibold shadow-glow">
            {initials || "•"}
          </div>
        </div>
      </header>

      <nav className="border-b border-border bg-[var(--surface)] sticky top-0 z-30">
        <div className="max-w-2xl mx-auto overflow-x-auto no-scrollbar">
          <ul className="flex gap-1 px-3 py-2 min-w-max">
            {tabs.map((t) => {
              const target = t.end ? base : `${base}${t.to.replace("/portal/c/$token", "")}`;
              const active = t.end ? path === base || path === `${base}/` : path.startsWith(target);
              const Icon = t.icon;
              return (
                <li key={t.to}>
                  <Link
                    to={t.to}
                    params={{ token } as any}
                    className={`flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-medium transition-colors ${
                      active ? "gradient-primary text-primary-foreground shadow-glow" : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {t.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      </nav>

      <main className="max-w-2xl mx-auto px-4 py-5 pb-16">
        <Outlet />
      </main>

      <footer className="text-center text-[11px] text-muted-foreground py-6">
        Powered by Home Trades Co · Private link — do not share publicly.
      </footer>
    </div>
  );
}

function NotFoundPortal() {
  return (
    <div className="portal-theme min-h-screen grid place-items-center px-6 text-center">
      <div className="max-w-sm">
        <h1 className="text-lg font-semibold">Link not found</h1>
        <p className="text-sm text-muted-foreground mt-2">
          This portal link is no longer active. Please contact your tradesperson for a fresh link.
        </p>
      </div>
    </div>
  );
}
