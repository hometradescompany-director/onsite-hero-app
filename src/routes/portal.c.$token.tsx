// Customer portal shell — Mission Control language.
// Mobile-first: sticky top identity bar + fixed 5-tab bottom nav.
// Each tab hosts a vertically scrolling "control centre" route.
import { createFileRoute, Link, Outlet, useRouterState } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Suspense } from "react";
import { Home, Building2, Hammer, Wallet, LayoutGrid, Bell } from "lucide-react";
import { getCustomerPortal } from "@/modules/customer-portal/lib/portal.functions";

export const Route = createFileRoute("/portal/c/$token")({
  head: () => ({
    meta: [
      { title: "Your portal — HTC Hub" },
      { name: "robots", content: "noindex, nofollow" },
      { name: "description", content: "Private customer portal" },
      { name: "theme-color", content: "#0a1224" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
    ],
  }),
  component: PortalLayout,
});

type Tab = { to: string; label: string; icon: any; end?: boolean };
const tabs: Tab[] = [
  { to: "/portal/c/$token", label: "Home", icon: Home, end: true },
  { to: "/portal/c/$token/property", label: "Property", icon: Building2 },
  { to: "/portal/c/$token/jobs", label: "Projects", icon: Hammer },
  { to: "/portal/c/$token/invoices", label: "Finance", icon: Wallet },
  { to: "/portal/c/$token/more", label: "More", icon: LayoutGrid },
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
      <div className="flex items-center gap-3">
        <span className="h-2 w-2 rounded-full bg-[var(--primary)] pulse-ring" />
        Initialising your control centre…
      </div>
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
    <div className="portal-theme min-h-screen">
      {/* Sticky top identity bar */}
      <header className="sticky top-0 z-40 backdrop-blur-xl bg-[color-mix(in_oklab,var(--background)_75%,transparent)] border-b hairline">
        <div className="max-w-2xl mx-auto px-4 py-3 flex items-center gap-3">
          <div className="h-9 w-9 rounded-xl grid place-items-center relative overflow-hidden"
               style={{ background: "var(--gradient-primary)" }}>
            <span className="text-[13px] font-black text-[var(--primary-foreground)] tracking-tight">HTC</span>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground leading-none">Control Centre</p>
            <p className="text-sm font-semibold truncate mt-0.5">Hi {first}</p>
          </div>
          <button
            aria-label="Notifications"
            className="relative h-9 w-9 grid place-items-center rounded-xl glass"
          >
            <Bell className="h-4 w-4" />
            <span className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-[var(--warning)]" />
          </button>
          <div className="h-9 w-9 rounded-full grid place-items-center text-xs font-bold glass-strong shadow-glow">
            {initials || "•"}
          </div>
        </div>
      </header>

      {/* Scrolling control-centre content */}
      <main className="max-w-2xl mx-auto px-4 pt-4 pb-32" key={pathTabKey(path, base)}>
        <Outlet />
      </main>

      {/* Fixed bottom tab bar */}
      <nav
        aria-label="Portal sections"
        className="fixed bottom-0 inset-x-0 z-40 pb-[env(safe-area-inset-bottom)] backdrop-blur-2xl bg-[color-mix(in_oklab,var(--background)_82%,transparent)] border-t hairline"
      >
        <ul className="max-w-2xl mx-auto grid grid-cols-5">
          {tabs.map((t) => {
            const target = t.end ? base : `${base}${t.to.replace("/portal/c/$token", "")}`;
            const active = t.end ? path === base || path === `${base}/` : path.startsWith(target);
            const Icon = t.icon;
            return (
              <li key={t.to}>
                <Link
                  to={t.to}
                  params={{ token } as any}
                  className="relative flex flex-col items-center justify-center gap-1 py-2.5 min-h-[56px] text-[10px] font-medium tracking-wide"
                  aria-current={active ? "page" : undefined}
                >
                  {active && (
                    <span className="absolute top-0 left-1/2 -translate-x-1/2 h-[2px] w-8 rounded-b-full bg-[var(--primary)] shadow-[0_0_12px_var(--primary)]" />
                  )}
                  <Icon
                    className={`h-[18px] w-[18px] transition-colors ${active ? "text-[var(--primary)]" : "text-muted-foreground"}`}
                    strokeWidth={active ? 2.4 : 1.8}
                  />
                  <span className={active ? "text-foreground" : "text-muted-foreground"}>{t.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}

// Reset scroll position when switching tabs (not when navigating within a tab).
function pathTabKey(path: string, base: string) {
  const rest = path.replace(base, "");
  const seg = rest.split("/").filter(Boolean)[0] ?? "home";
  return seg;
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
