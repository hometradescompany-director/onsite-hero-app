import { createFileRoute, Link, Outlet, useRouterState, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { useStore } from "@/lib/store";
import { useAuth } from "@/features/auth/AuthProvider";
import { Home, Hammer, FileText, Receipt, Image, MessageSquare, ShieldCheck, History, Sparkles } from "lucide-react";

export const Route = createFileRoute("/portal/$customerId")({
  component: PortalLayout,
});

type Tab = { to: any; label: string; icon: any; end?: boolean };
const tabs: Tab[] = [
  { to: "/portal/$customerId", label: "Home", icon: Home, end: true },
  { to: "/portal/$customerId/jobs", label: "Jobs", icon: Hammer },
  { to: "/portal/$customerId/quotes", label: "Quotes", icon: FileText },
  { to: "/portal/$customerId/invoices", label: "Bills", icon: Receipt },
  { to: "/portal/$customerId/photos", label: "Photos", icon: Image },
  { to: "/portal/$customerId/messages", label: "Chat", icon: MessageSquare },
  { to: "/portal/$customerId/documents", label: "Docs", icon: ShieldCheck },
  { to: "/portal/$customerId/history", label: "History", icon: History },
  { to: "/portal/$customerId/inspiration", label: "Ideas", icon: Sparkles },
];

function PortalLayout() {
  const nav = useNavigate();
  const { user, loading } = useAuth();
  const { customerId } = Route.useParams();
  const customer = useStore((s) => s.customers.find((c) => c.id === customerId));
  const path = useRouterState({ select: (s) => s.location.pathname });
  const base = `/portal/${customerId}`;

  useEffect(() => {
    if (!loading && !user) nav({ to: "/login" });
  }, [user, loading, nav]);

  if (!customer) {
    return (
      <div className="portal-theme min-h-screen grid place-items-center px-6">
        <div className="max-w-sm text-center text-sm text-muted-foreground">
          Loading your portal…
        </div>
      </div>
    );
  }

  return (
    <div className="portal-theme">
      <header className="px-5 pt-6 pb-4 border-b border-border bg-[var(--surface)]">
        <div className="max-w-2xl mx-auto flex items-center justify-between">
          <div>
            <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Home Trades Co</p>
            <h1 className="text-xl font-semibold mt-0.5">Hi {customer.name.split(" ")[0]} 👋</h1>
            <p className="text-xs text-muted-foreground mt-0.5">{customer.address}</p>
          </div>
          <div className="h-11 w-11 rounded-full gradient-primary text-primary-foreground grid place-items-center font-semibold shadow-glow">
            {customer.name.split(" ").map((n) => n[0]).slice(0, 2).join("")}
          </div>
        </div>
      </header>

      <nav className="border-b border-border bg-[var(--surface)] sticky top-0 z-30">
        <div className="max-w-2xl mx-auto overflow-x-auto no-scrollbar">
          <ul className="flex gap-1 px-3 py-2 min-w-max">
            {tabs.map((t) => {
              const target = t.end ? base : `${base}${t.to.replace("/portal/$customerId", "")}`;
              const active = t.end ? path === base || path === `${base}/` : path.startsWith(target);
              const Icon = t.icon;
              return (
                <li key={t.to}>
                  <Link
                    to={t.to}
                    params={{ customerId } as any}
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
        Powered by Home Trades Co · Need help? <a className="underline" href="tel:0400000000">Call us</a>
      </footer>
    </div>
  );
}
