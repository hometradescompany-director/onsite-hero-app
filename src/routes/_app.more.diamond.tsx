// Diamond — domain layout. One header, one lens rail, one Outlet.
import { pageHead } from "@/lib/site";
import { createFileRoute, Link, Outlet, useRouterState } from "@tanstack/react-router";
import { AlertTriangle, Loader2, RefreshCw } from "lucide-react";
import { HtcCard } from "@/components/htc";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/more/diamond")({
  head: () => pageHead("Diamond", "Diamond security console: bounded defensive test runs, reports and receipts."),
  pendingComponent: DiamondLoading,
  errorComponent: (p) => <DiamondError error={p.error as Error} reset={p.reset} />,
  component: DiamondLayout,
});

function DiamondLoading() {
  return (
    <div className="px-4 py-8">
      <HtcCard variant="glass" className="mx-auto max-w-md p-5 text-center">
        <Loader2 className="mx-auto h-5 w-5 animate-spin text-primary" />
        <p className="mt-3 text-sm font-semibold">Opening Diamond…</p>
        <p className="mt-1 text-[12px] text-muted-foreground">Reading targets, attestations and recorded refusals.</p>
      </HtcCard>
    </div>
  );
}

function DiamondError({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <div className="px-4 py-8">
      <HtcCard variant="glass" className="mx-auto max-w-md p-5 text-center">
        <AlertTriangle className="mx-auto h-5 w-5 text-destructive" />
        <p className="mt-3 text-sm font-semibold">Diamond could not render</p>
        <p className="mt-1 text-[12px] leading-snug text-muted-foreground">{error.message}</p>
        <Button type="button" size="sm" onClick={reset} className="mt-4 rounded-lg">
          <RefreshCw className="h-4 w-4" /> Retry
        </Button>
      </HtcCard>
    </div>
  );
}

const LENSES: { to: string; label: string; exact?: boolean }[] = [
  { to: "/more/diamond", label: "Console", exact: true },
  { to: "/more/diamond/operator", label: "Operator" },
  { to: "/more/diamond/notifications", label: "Notifications" },
  { to: "/more/diamond/report", label: "Report" },
  { to: "/more/diamond/receipt", label: "Receipt" },
  { to: "/more/diamond/expansion", label: "Expansion" },
];

function DiamondLayout() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  return (
    <div>
      <nav className="sticky top-0 z-20 border-b border-border/50 bg-background/70 px-3 py-2 backdrop-blur-xl">
        <div className="flex gap-1.5 overflow-x-auto">
          {LENSES.map((l) => {
            const active = l.exact ? pathname === l.to : pathname.startsWith(l.to);
            return (
              <Link
                key={l.to}
                to={l.to}
                className={cn(
                  "shrink-0 rounded-full border px-3 py-1 text-[11px] font-medium transition-colors",
                  active
                    ? "border-primary/40 bg-primary/15 text-primary"
                    : "border-border/60 bg-card/40 text-muted-foreground hover:text-foreground",
                )}
              >
                {l.label}
              </Link>
            );
          })}
        </div>
      </nav>
      <p className="px-3 pt-2 text-[10.5px] leading-relaxed text-muted-foreground">
        <span className="font-semibold text-foreground">Authorised preview.</span> This bounded
        defensive interface is recorded as <span className="font-mono">seed.diamond-bounded-interface</span>{" "}
        (receipt PROM-DIAMOND-IFACE-2026-09-09). Runtime, commercial, permission, spending, Guardian
        and agentic expansion remain deferred under{" "}
        <span className="font-mono">seed.diamond-runtime-expansion</span>.
      </p>
      <Outlet />

    </div>
  );
}
