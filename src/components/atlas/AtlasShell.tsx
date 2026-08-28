// Atlas shell — one persistent chrome for the three lenses.
//
// Desktop gets a restrained top rail; mobile keeps the compact bottom bar.
// Both render the same lens set so nothing forks. Holons (formerly Companions) is an
// integration boundary: visible in development, hidden in production until
// the real Mythic registry is transplanted.
import { Link, useRouterState } from "@tanstack/react-router";
import { Map as MapIcon, LayoutGrid, Sparkles, Search, MoreHorizontal, Bell, Plus, Home } from "lucide-react";
import type { ReactNode } from "react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { CommandPalette } from "@/components/CommandPalette";
import { HubSwitcher } from "@/components/atlas/HubSwitcher";
import { AtlasBreadcrumb } from "@/components/atlas/AtlasBreadcrumb";
import { ResearcherModeBanner } from "@/modules/research-access/components/ResearcherModeBanner";
import { COMPANIONS_ENABLED } from "@/modules/companions/integration";
import { toast } from "sonner";

export type LensTab = { to: string; label: string; icon: typeof MapIcon; exact?: boolean };

export const ATLAS_LENSES: LensTab[] = [
  { to: "/atlas", label: "Atlas", icon: Home, exact: true },
  { to: "/atlas/map", label: "Map", icon: MapIcon },
  { to: "/atlas/hub", label: "Hub", icon: LayoutGrid },
  ...(COMPANIONS_ENABLED
    ? [{ to: "/atlas/holons", label: "Holons", icon: Sparkles }]
    : []),
];

export function openPalette() {
  window.dispatchEvent(new KeyboardEvent("keydown", { key: "k", metaKey: true }));
}

export function AtlasShell({ children }: { children: ReactNode }) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const isActive = (to: string, exact?: boolean) =>
    exact ? path === to || path === `${to}/` : path.startsWith(to);

  const tabs = [
    ...ATLAS_LENSES,
    { to: "__search", label: "Search", icon: Search },
    { to: "/more", label: "More", icon: MoreHorizontal },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <ResearcherModeBanner />
      <header className="safe-top sticky top-0 z-40 glass-nav border-b border-border/60">
        <div className="max-w-5xl mx-auto px-3 pt-2 pb-2.5 flex items-center gap-2">
          <div className="flex shrink-0 items-center gap-1.5 pr-1">
            <HubSwitcher />
          </div>

          {/* Desktop top rail */}
          <nav className="hidden md:flex items-center gap-1">
            {ATLAS_LENSES.map((l) => {
              const Icon = l.icon;
              const active = isActive(l.to, l.exact);
              return (
                <Link
                  key={l.to}
                  to={l.to}
                  className={`flex items-center gap-1.5 h-9 px-3 rounded-xl text-[12px] font-semibold transition ${
                    active
                      ? "gradient-primary text-primary-foreground shadow-glow"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {l.label}
                </Link>
              );
            })}
            <Link
              to="/more"
              className="flex items-center gap-1.5 h-9 px-3 rounded-xl text-[12px] font-semibold text-muted-foreground hover:text-foreground transition"
            >
              <MoreHorizontal className="h-4 w-4" />
              More
            </Link>
          </nav>

          <button
            onClick={openPalette}
            className="flex-1 min-w-0 flex items-center gap-2 h-9 px-2.5 sm:px-3 rounded-xl glass text-[12px] text-muted-foreground hover:text-foreground transition"
            aria-label="Search Atlas"
          >
            <Search className="h-3.5 w-3.5" />
            <span className="flex-1 text-left truncate">Search everything…</span>
            <kbd className="hidden sm:inline text-[9px] font-mono px-1.5 py-0.5 rounded bg-muted/60 border border-border/60">⌘K</kbd>
          </button>
          <button
            onClick={() =>
              toast.info("Notifications inbox — coming next", {
                description: "Steward will surface priority events here.",
              })
            }
            className="relative grid shrink-0 place-items-center h-9 w-9 rounded-xl glass text-muted-foreground hover:text-foreground transition"
            aria-label="Notifications"
          >
            <Bell className="h-4 w-4" />
            <span className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-primary pulse-dot" />
          </button>
          <button
            onClick={openPalette}
            className="grid shrink-0 place-items-center h-9 w-9 rounded-xl gradient-primary text-primary-foreground shadow-glow active:scale-95 transition"
            aria-label="Quick create"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>
      </header>

      <div className="w-full max-w-5xl mx-auto px-3 pt-2">
        <AtlasBreadcrumb />
      </div>

      <main className="flex-1 pb-28 md:pb-10 w-full max-w-5xl mx-auto">{children}</main>

      <ThemeToggle />
      <CommandPalette />

      {/* Mobile bottom navigation */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 safe-bottom border-t border-border/60 glass-nav">
        <ul
          className="grid max-w-md mx-auto"
          style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}
        >
          {tabs.map((t) => {
            const Icon = t.icon;
            if (t.to === "__search") {
              return (
                <li key={t.to}>
                  <button
                    onClick={openPalette}
                    className="w-full flex flex-col items-center gap-1 py-2.5 text-[10px] font-medium tracking-wide uppercase text-muted-foreground hover:text-foreground transition-colors"
                  >
                    <span className="grid place-items-center h-9 w-9 rounded-xl">
                      <Icon className="h-[18px] w-[18px]" strokeWidth={2.2} />
                    </span>
                    {t.label}
                  </button>
                </li>
              );
            }
            const active = isActive(t.to, (t as LensTab).exact);
            return (
              <li key={t.to}>
                <Link
                  to={t.to}
                  className={`flex flex-col items-center gap-1 py-2.5 text-[10px] font-medium tracking-wide uppercase transition-colors ${
                    active ? "text-primary" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <span
                    className={`grid place-items-center h-9 w-9 rounded-xl transition-all duration-300 ${
                      active ? "gradient-primary text-primary-foreground shadow-glow scale-105" : ""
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
