import { Link, Outlet, useRouterState } from "@tanstack/react-router";
import { Home, Users, FileText, Hammer, Sparkles } from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { CommandPalette } from "@/components/CommandPalette";

const tabs = [
  { to: "/dashboard", label: "Today", icon: Home },
  { to: "/jobs", label: "Jobs", icon: Hammer },
  { to: "/customers", label: "People", icon: Users },
  { to: "/quotes", label: "Quotes", icon: FileText },
  { to: "/more", label: "More", icon: Sparkles },
];

export function AppShell() {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const isActive = (to: string) => (to === "/dashboard" ? path === "/dashboard" : path.startsWith(to));

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <main className="flex-1 pb-24">
        <Outlet />
      </main>

      <ThemeToggle />
      <CommandPalette />

      <nav className="fixed bottom-0 inset-x-0 z-40 safe-bottom border-t border-border bg-background/85 backdrop-blur-xl">
        <ul className="grid grid-cols-5 max-w-md mx-auto">
          {tabs.map((t) => {
            const active = isActive(t.to);
            const Icon = t.icon;
            return (
              <li key={t.to}>
                <Link
                  to={t.to}
                  className={`flex flex-col items-center gap-1 py-2.5 text-[10px] font-medium tracking-wide uppercase transition-colors ${
                    active ? "text-primary" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <span
                    className={`grid place-items-center h-9 w-9 rounded-xl transition-all ${
                      active ? "gradient-primary text-primary-foreground shadow-glow" : "bg-transparent"
                    }`}
                  >
                    <Icon className="h-[18px] w-[18px]" strokeWidth={2.2} />
                  </span>
                  {t.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
