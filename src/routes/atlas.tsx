import { createFileRoute, Outlet, useNavigate, Link, useRouterState } from "@tanstack/react-router";
import { useEffect } from "react";
import { LogIn, Sprout } from "lucide-react";
import { z } from "zod";
import { AtlasShell } from "@/components/atlas/AtlasShell";
import { AtlasContextProvider } from "@/atlas/shell/AtlasContext";
import { useAuth } from "@/features/auth/AuthProvider";
import { isResearcherPath } from "@/modules/research-access/types";

const searchSchema = z.object({
  selKind: z.string().optional(),
  selId: z.string().optional(),
  selLabel: z.string().optional(),
  // Atlas Home representation switch. Representation only — never authority.
  view: z.enum(["spatial", "operational"]).optional(),
});

export const Route = createFileRoute("/atlas")({
  validateSearch: (raw: Record<string, unknown>) => searchSchema.parse(raw),
  component: AtlasArea,
});

function AtlasArea() {
  const search = Route.useSearch();
  const nav = useNavigate();
  const { user, loading, isStaff, isCustomer, isResearcher } = useAuth();
  const path = useRouterState({ select: (s) => s.location.pathname });
  // Researchers may open the read-only spatial/system lenses only.
  const researcherAllowed = isResearcher && !isStaff && isResearcherPath(path, true);

  useEffect(() => {
    if (loading || researcherAllowed) return;
    if (!user) return;
    if (!isStaff && isResearcher) { nav({ to: "/atlas" }); return; }
    if (!isStaff && isCustomer) { nav({ to: "/portal" }); return; }
    if (!isStaff) { nav({ to: "/login", search: { next: undefined } }); return; }
  }, [user, loading, isStaff, isCustomer, isResearcher, researcherAllowed, nav]);

  if (loading) {
    return (
      <div className="min-h-screen grid place-items-center bg-background">
        <div className="text-sm text-muted-foreground">Loading…</div>
      </div>
    );
  }

  if (!researcherAllowed && (!user || !isStaff)) {
    return (
      <div className="min-h-screen grid place-items-center bg-background px-5">
        <div className="w-full max-w-sm rounded-2xl border border-border/60 bg-card/50 backdrop-blur-xl p-5 space-y-4 text-center">
          <div>
            <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Signed out</p>
            <h1 className="text-lg font-semibold mt-1">Sign in to enter Atlas</h1>
            <p className="text-[12px] text-muted-foreground leading-snug mt-1.5">
              Map, Hub and Companions read live registry state, so they need an account.
              The projection tree is derived, not stored — explore it without signing in.
            </p>
          </div>
          <div className="space-y-2">
            <Link
              to="/login"
              search={{ next: "/atlas" }}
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

  return (
    <AtlasContextProvider search={search}>
      <AtlasShell>
        <Outlet />
      </AtlasShell>
    </AtlasContextProvider>
  );
}
