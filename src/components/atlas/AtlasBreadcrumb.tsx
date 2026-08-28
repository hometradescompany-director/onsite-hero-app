// Atlas-level return path. The smallest shell affordance that keeps Atlas
// present while the user is inside a hub or building: Atlas > Software > Witness.
//
// It reads the current pathname plus the persisted Atlas navigation context,
// so the hub/building the descent started from is restored even when the URL
// alone cannot express it. It owns no state and grants no authority.
import { Link, useRouterState } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";
import { useAtlasReturnPath } from "@/atlas/shell/return-path";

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
  holons: "Holons",
  // Historical alias — the published name of this surface until 2026-08-29.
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
  const context = useAtlasReturnPath(path);

  const contextSegs = context ? context.to.split("/").filter(Boolean) : [];
  const allSegs = path.split("/").filter(Boolean);
  const tail = context ? allSegs.slice(contextSegs.length) : allSegs;
  const segs = tail.slice(0, max);

  return (
    <nav aria-label="Atlas breadcrumb" className="flex items-center gap-1 min-w-0">
      <Link
        to="/atlas"
        search={context ? { view: context.view } : undefined}
        className="text-[11px] font-semibold text-primary hover:underline shrink-0"
        data-testid="atlas-breadcrumb-root"
      >
        Atlas
      </Link>
      {context && (
        <span className="flex items-center gap-1 min-w-0">
          <ChevronRight className="h-3 w-3 text-muted-foreground shrink-0" />
          <Link
            to={context.to}
            className="text-[11px] font-semibold text-muted-foreground hover:text-foreground truncate"
            data-testid="atlas-breadcrumb-context"
          >
            {context.label}
          </Link>
        </span>
      )}
      {segs.map((seg) => (
        <span key={seg} className="flex items-center gap-1 min-w-0">
          <ChevronRight className="h-3 w-3 text-muted-foreground shrink-0" />
          <span className="text-[11px] text-muted-foreground truncate">{label(seg)}</span>
        </span>
      ))}
    </nav>
  );
}
