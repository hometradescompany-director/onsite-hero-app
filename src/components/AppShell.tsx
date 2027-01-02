import { Link, Outlet, useRouterState } from "@tanstack/react-router";
import { useEffect } from "react";
import {
  Home,
  Users,
  FileText,
  Hammer,
  Sparkles,
  Search,
  Bell,
  Plus,
  Bot,
  Boxes,
} from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { CommandPalette } from "@/components/CommandPalette";
import { HubSwitcher } from "@/components/atlas/HubSwitcher";
import { OrganisationSwitcher } from "@/modules/tenancy/components/OrganisationSwitcher";
import { AtlasBreadcrumb } from "@/components/atlas/AtlasBreadcrumb";
import { ResearcherModeBanner } from "@/modules/research-access/components/ResearcherModeBanner";
import { Chippy } from "@/components/chippy/Chippy";
import { Button } from "@/components/ui/button";
import {
  applySecureDisplayForSurface,
  resolveSecureDisplayAdapter,
} from "@/modules/secure-display";
import { toast } from "sonner";

const tabs = [
  { to: "/atlas/hub", label: "Hub", icon: Home },
  { to: "/jobs", label: "Jobs", icon: Hammer },
  { to: "/customers", label: "People", icon: Users },
  { to: "/quotes", label: "Quotes", icon: FileText },
  { to: "/more", label: "More", icon: Sparkles },
];

// Fires the same shortcut the CommandPalette listens for, so external
// affordances (search button, quick-create button) open the palette.
function openPalette() {
  window.dispatchEvent(new KeyboardEvent("keydown", { key: "k", metaKey: true }));
}

export function AppShell() {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const community = path.replace(/\/$/, "") === "/more/community-events";
  const isActive = (to: string) => path.startsWith(to);

  useEffect(() => {
    const adapter = resolveSecureDisplayAdapter();
    return applySecureDisplayForSurface(adapter, {
      path,
      product: path.split("/").filter(Boolean)[1] ?? "atlas",
    });
  }, [path]);

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <ResearcherModeBanner />
      {/* Global glass top bar — universal search, notifications, quick create */}
      <header className="safe-top sticky top-0 z-40 glass-nav border-b border-border/60">
        <div
          className={`max-w-md mx-auto px-3 pt-2 pb-2.5 flex items-center gap-2 ${community ? "flex-wrap" : ""}`}
        >
          <div
            className={`flex items-center gap-1.5 pr-1 ${community ? "basis-full min-w-0 flex-wrap" : ""}`}
          >
            <HubSwitcher />
            <OrganisationSwitcher />
          </div>
          <Button
            asChild
            variant="ghost"
            size="icon"
            className="h-9 w-9 shrink-0 rounded-xl glass text-muted-foreground hover:text-foreground"
          >
            <Link to="/more/software" aria-label="Open Software Hub" title="Software Hub">
              <Boxes className="h-4 w-4" />
            </Link>
          </Button>
          <button
            onClick={openPalette}
            className={`flex-1 ${community ? "min-w-0" : ""} flex items-center gap-2 h-9 px-3 rounded-xl glass text-[12px] text-muted-foreground hover:text-foreground transition`}
            aria-label="Search HTC Hub"
          >
            <Search className="h-3.5 w-3.5" />
            <span className="flex-1 text-left truncate">Search everything…</span>
            <kbd className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-muted/60 border border-border/60">
              ⌘K
            </kbd>
          </button>
          <button
            onClick={() =>
              toast.info("Notifications inbox — coming next", {
                description: "Steward will surface priority events here.",
              })
            }
            className="relative grid place-items-center h-9 w-9 rounded-xl glass text-muted-foreground hover:text-foreground transition"
            aria-label="Notifications"
          >
            <Bell className="h-4 w-4" />
            <span className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-primary pulse-dot" />
          </button>
          <button
            onClick={openPalette}
            className="grid place-items-center h-9 w-9 rounded-xl gradient-primary text-primary-foreground shadow-glow active:scale-95 transition"
            aria-label="Quick create"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Atlas-level return path — Atlas stays present inside every hub. */}
      <div className="max-w-md mx-auto w-full px-3 pt-2">
        <AtlasBreadcrumb />
      </div>

      <main className="flex-1 pb-28">
        <Outlet />
      </main>

      <ThemeToggle />
      <CommandPalette />

      {/* Chippy — the Eyes overlay. Observation only; it never writes. */}
      <Chippy />

      {/* Aaron — the ambient AI presence. Quiet, always available. */}
      <button
        onClick={() =>
          toast("Aaron is warming up", {
            description: "Ambient AI assistant · full presence in Phase 2.",
          })
        }
        className="fixed bottom-24 right-4 z-40 h-12 w-12 rounded-full glass-strong grid place-items-center text-primary hover:text-primary-foreground hover:bg-primary/90 hover:border-primary transition-all shadow-glow active:scale-95"
        aria-label="Ask Aaron"
      >
        <Bot className="h-5 w-5" />
        <span className="sr-only">Aaron — HTC Hub AI</span>
      </button>

      {/* Bottom tab bar — glass, breathes with active tab */}
      <nav className="fixed bottom-0 inset-x-0 z-30 safe-bottom border-t border-border/60 glass-nav">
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
                    className={`grid place-items-center h-9 w-9 rounded-xl transition-all duration-300 ${
                      active
                        ? "gradient-primary text-primary-foreground shadow-glow scale-105"
                        : "bg-transparent"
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
