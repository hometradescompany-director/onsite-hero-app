// Atlas-level return path. The smallest shell affordance that keeps Atlas
// present while the user is inside a hub or building: Atlas > Software > Witness.
//
// It reads the current pathname only. It owns no state and grants no authority.
import { Link, useRouterState } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";

const LABELS: Record<string, string> = {
  more: "Hubs & buildings",
  software: "Software",
  witness: "Witness",
  cropzero: "CropZero",
  diamond: "Diamond",
  registry: "Registry",
  gateway: "Gateway",
  cosmos: "Cosmos",
  consoles: "Consoles",
  hubs: "Hubs",
  map: "Map",
  hub: "Hub",
  companions: "Companions",
  jobs: "Jobs",
  quotes: "Quotes",
  customers: "People",
};

function label(seg: string) {
  return LABELS[seg] ?? seg.replace(/-/g, " ").replace(/^\w/, (c) => c.toUpperCase());
}

export function AtlasBreadcrumb({ max = 3 }: { max?: number }) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const segs = path.split("/").filter(Boolean).slice(0, max);

  return (
    <nav aria-label="Atlas breadcrumb" className="flex items-center gap-1 min-w-0">
      <Link
        to="/atlas"
        className="text-[11px] font-semibold text-primary hover:underline shrink-0"
        data-testid="atlas-breadcrumb-root"
      >
        Atlas
      </Link>
      {segs.map((seg) => (
        <span key={seg} className="flex items-center gap-1 min-w-0">
          <ChevronRight className="h-3 w-3 text-muted-foreground shrink-0" />
          <span className="text-[11px] text-muted-foreground truncate">{label(seg)}</span>
        </span>
      ))}
    </nav>
  );
}
