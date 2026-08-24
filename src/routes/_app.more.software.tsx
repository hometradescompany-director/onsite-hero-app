// Software Hub — domain layout. One header, one lens rail, one Outlet.
import { createFileRoute, Link, Outlet, useRouterState } from "@tanstack/react-router";
import { PageHeader } from "@/components/PageHeader";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/more/software")({
  component: SoftwareLayout,
});

const LENSES: { to: string; label: string; exact?: boolean }[] = [
  { to: "/more/software", label: "Overview", exact: true },
  { to: "/more/software/map", label: "Map" },
  { to: "/more/software/products", label: "Products" },
  { to: "/more/software/repositories", label: "Repositories" },
  { to: "/more/software/modules", label: "Modules" },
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
  { to: "/more/software/questions", label: "Questions" },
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
