// Software Hub — domain layout. One header, one lens rail, one Outlet.
import { pageHead } from "@/lib/site";
import { createFileRoute, Link, Outlet, useRouterState } from "@tanstack/react-router";
import { AlertTriangle, Loader2, RefreshCw } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { HtcCard } from "@/components/htc";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/more/software")({
  head: () => pageHead("Software Hub", "Software Hub: products, repositories, deployments and their evidence."),
  pendingComponent: SoftwareRouteLoading,
  errorComponent: (p) => <SoftwareRouteError error={p.error as Error} reset={p.reset} />,
  component: SoftwareLayout,
});

function SoftwareRouteLoading() {
  return (
    <div className="px-4 py-8">
      <HtcCard variant="glass" className="mx-auto max-w-md p-5 text-center">
        <Loader2 className="mx-auto h-5 w-5 animate-spin text-primary" />
        <p className="mt-3 text-sm font-semibold">Opening Software Hub…</p>
        <p className="mt-1 text-[12px] text-muted-foreground">
          Loading the registry surface. If a registry projection fails, Atlas will show the error here instead of hanging.
        </p>
      </HtcCard>
    </div>
  );
}

function SoftwareRouteError({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <div className="px-4 py-8">
      <HtcCard variant="glass" className="mx-auto max-w-md p-5 text-center">
        <AlertTriangle className="mx-auto h-5 w-5 text-destructive" />
        <p className="mt-3 text-sm font-semibold">Software Hub failed to render</p>
        <p className="mt-1 text-[12px] leading-snug text-muted-foreground">
          The staff gate is open for this route, but the registry projection hit an error: {error.message}
        </p>
        <Button type="button" size="sm" onClick={reset} className="mt-4 rounded-lg">
          <RefreshCw className="h-4 w-4" /> Retry
        </Button>
      </HtcCard>
    </div>
  );
}

const LENSES: { to: string; label: string; exact?: boolean }[] = [
  { to: "/more/software", label: "Overview", exact: true },
  { to: "/more/software/map", label: "Map" },
  { to: "/more/software/federation", label: "Federation" },
  { to: "/more/software/delivery", label: "Delivery" },
  { to: "/more/software/receipts", label: "Receipts" },
  { to: "/more/software/products", label: "Products" },
  { to: "/more/software/repositories", label: "Repositories" },
  { to: "/more/software/modules", label: "Modules" },
  { to: "/more/software/library", label: "Library" },
  { to: "/more/software/changes", label: "Changes" },
  { to: "/more/software/deployments", label: "Deployments" },
  { to: "/more/software/dependencies", label: "Dependencies" },
  { to: "/more/software/decisions", label: "Decisions" },
  { to: "/more/software/constraints", label: "Constraints" },
  { to: "/more/software/events", label: "Events" },
  { to: "/more/software/observations", label: "Observations" },
  { to: "/more/software/agents", label: "Agents" },
  { to: "/more/software/causality", label: "Causality" },
  { to: "/more/software/bundles", label: "Bundles" },
  { to: "/more/software/provenance", label: "Provenance" },
  { to: "/more/software/doc-provenance", label: "Doc provenance" },
  { to: "/more/software/questions", label: "Questions" },
  { to: "/more/software/contradictions", label: "Contradictions" },
  { to: "/more/software/github", label: "GitHub" },
] as const;

function SoftwareLayout() {
  const path = useRouterState({ select: (s) => s.location.pathname });

  return (
    <div className="pb-10">
      <PageHeader
        title="Software"
        subtitle="Software as a living system — and a pressure test of the Atlas ontology"
        back="/more"
      />
      <nav className="sticky top-[60px] z-20 bg-background/85 backdrop-blur-xl border-b border-border/60">
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar px-4 py-2">
          {LENSES.map((l) => {
            const active = l.exact ? path === l.to || path === `${l.to}/` : path.startsWith(l.to);
            return (
              <Link
                key={l.to}
                to={l.to}
                className={cn(
                  "shrink-0 rounded-lg border px-2.5 py-1.5 text-[10.5px] font-semibold transition",
                  active
                    ? "border-primary/40 bg-primary/10 text-primary"
                    : "border-border/60 text-muted-foreground hover:text-foreground",
                )}
              >
                {l.label}
              </Link>
            );
          })}
        </div>
      </nav>
      <div className="px-4 pt-4">
        <Outlet />
      </div>
    </div>
  );
}
