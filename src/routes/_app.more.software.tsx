// Software Constellation — domain layout. One header, one lens rail, one Outlet.
import { pageHead } from "@/lib/site";
import { createFileRoute, Link, Outlet, useRouterState } from "@tanstack/react-router";
import { AlertTriangle, Loader2, RefreshCw } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { HtcCard } from "@/components/htc";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { SOFTWARE_HUB_LENSES } from "@/modules/software/navigation";

export const Route = createFileRoute("/_app/more/software")({
  head: () => pageHead("Software Constellation", "Software Constellation: products, repositories, deployments and their evidence."),
  pendingComponent: SoftwareRouteLoading,
  errorComponent: (p) => <SoftwareRouteError error={p.error as Error} reset={p.reset} />,
  component: SoftwareLayout,
});

function SoftwareRouteLoading() {
  return (
    <div className="px-4 py-8">
      <HtcCard variant="glass" className="mx-auto max-w-md p-5 text-center">
        <Loader2 className="mx-auto h-5 w-5 animate-spin text-primary" />
        <p className="mt-3 text-sm font-semibold">Opening Software Constellation…</p>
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
        <p className="mt-3 text-sm font-semibold">Software Constellation failed to render</p>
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

function SoftwareLayout() {
  const path = useRouterState({ select: (s) => s.location.pathname });

  return (
    <div className="pb-10">
      <PageHeader
        title="Software Constellation"
        subtitle="Software as a living system — and a pressure test of the Atlas ontology"
        back="/atlas"
      />
      <nav className="sticky top-[60px] z-20 bg-background/85 backdrop-blur-xl border-b border-border/60">
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar px-4 py-2">
          {SOFTWARE_HUB_LENSES.map((l) => {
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
