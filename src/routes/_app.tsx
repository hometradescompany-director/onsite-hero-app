import { createFileRoute, useNavigate, Link, useRouterState } from "@tanstack/react-router";
import { useEffect } from "react";
import { LogIn, Sprout } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/features/auth/AuthProvider";
import { isResearcherPath, isWithinSubtree } from "@/modules/research-access/types";

export const Route = createFileRoute("/_app")({
  component: StaffArea,
});

// Subtrees that read only declared, static registry state (no live rows) and
// are therefore readable without a staff session.
// CropZero qualifies: it reads no rows at all — every value is computed
// deterministically in the browser from the portable package.
// Eyes HUD qualifies too: V0 runs entirely in the browser over synthetic
// adapters, persists nothing and contacts no source system (see
// src/modules/eyes/DOCTRINE.md, "Storage"), so it exposes no live registry row.
const OPEN_SUBTREES = ["/more/software", "/more/cropzero", "/more/witness", "/more/eyes-hud"];

function StaffArea() {
  const nav = useNavigate();
  const { user, loading, isStaff, isCustomer, isResearcher } = useAuth();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const isOpen = OPEN_SUBTREES.some((p) => isWithinSubtree(path, p));
  // Researchers may open read-only research surfaces, nothing else.
  const researcherAllowed = isResearcher && !isStaff && isResearcherPath(path);

  useEffect(() => {
    if (loading || isOpen || researcherAllowed) return;
    if (!user) return; // signed out: show the hint below instead of a blank screen
    if (!isStaff && isResearcher) { nav({ to: "/more/software" }); return; }
    if (!isStaff && isCustomer) { nav({ to: "/portal" }); return; }
    if (!isStaff) { nav({ to: "/login", search: { next: undefined } }); return; }
  }, [user, loading, isStaff, isCustomer, isResearcher, isOpen, researcherAllowed, nav]);

  if (loading && !isOpen) {
    return (
      <div className="min-h-screen grid place-items-center bg-background">
        <div className="text-sm text-muted-foreground">Loading…</div>
      </div>
    );
  }

  if (!isOpen && !researcherAllowed && (!user || !isStaff)) {

    return (
      <div className="min-h-screen grid place-items-center bg-background px-5">
        <div className="w-full max-w-sm rounded-2xl border border-border/60 bg-card/50 backdrop-blur-xl p-5 space-y-4 text-center">
          <div>
            <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
              Signed out
            </p>
            <h1 className="text-lg font-semibold mt-1">Sign in to open the Hub</h1>
            <p className="text-[12px] text-muted-foreground leading-snug mt-1.5">
              This console reads live registry state, so it needs an account. The projection
              tree is derived, not stored — you can explore it right now without signing in.
            </p>
          </div>
          <div className="space-y-2">
            <Link
              to="/login"
              search={{ next: "/more/hubs/genesis" }}
              className="w-full flex items-center justify-center gap-1.5 rounded-xl border border-primary/40 bg-primary/10 px-3 py-2.5 text-[12px] font-semibold text-primary hover:bg-primary/20 transition"
            >
              <LogIn className="h-4 w-4" /> Sign in
            </Link>
            <Link
              to="/explore/tree"
              className="w-full flex items-center justify-center gap-1.5 rounded-xl border border-border/60 bg-card/40 px-3 py-2.5 text-[12px] font-semibold text-muted-foreground hover:text-foreground transition"
            >
              <Sprout className="h-4 w-4" /> Explore the Tree lens (demo)
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return <AppShell />;
}

