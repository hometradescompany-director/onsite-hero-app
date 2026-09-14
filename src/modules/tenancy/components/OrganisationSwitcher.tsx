// Compact business switcher for the Trade Hub top bar.
// Shows the business currently being operated in, and marks synthetic
// fixture businesses as TEST so they can never be mistaken for real trade.

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Building2, Check, FlaskConical } from "lucide-react";
import { toast } from "sonner";
import { listMyOrganisations, switchOrganisation } from "../lib/tenancy.functions";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function OrganisationSwitcher() {
  const list = useServerFn(listMyOrganisations);
  const doSwitch = useServerFn(switchOrganisation);
  const qc = useQueryClient();

  const { data: orgs } = useQuery({
    queryKey: ["my-organisations"],
    queryFn: () => list(),
    staleTime: 60_000,
  });

  const mutate = useMutation({
    mutationFn: (organisationId: string) => doSwitch({ data: { organisationId } }),
    onSuccess: async (res) => {
      if (!res?.ok) { toast.error(res?.reason ?? "Could not switch business"); return; }
      await qc.invalidateQueries();
      toast.success("Business switched");
    },
    onError: () => toast.error("Could not switch business"),
  });

  if (!orgs?.length) return null;
  const active = orgs.find((o) => o.active) ?? orgs[0];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="flex items-center gap-1.5 h-9 px-2.5 rounded-xl glass text-[11px] font-semibold text-muted-foreground hover:text-foreground transition max-w-[9.5rem]"
        aria-label="Switch business"
      >
        {active.is_synthetic ? <FlaskConical className="h-3.5 w-3.5 text-amber-500" /> : <Building2 className="h-3.5 w-3.5" />}
        <span className="truncate">{active.name}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-60">
        <DropdownMenuLabel className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
          Business
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {orgs.map((o) => (
          <DropdownMenuItem
            key={o.id}
            disabled={o.state !== "active" || mutate.isPending}
            onSelect={() => { if (!o.active) mutate.mutate(o.id); }}
            className="gap-2 text-[12px]"
          >
            {o.active ? <Check className="h-3.5 w-3.5 text-primary" /> : <span className="w-3.5" />}
            <span className="flex-1 truncate">{o.name}</span>
            {o.is_synthetic && (
              <span className="text-[9px] font-semibold uppercase tracking-wider text-amber-500 border border-amber-500/40 rounded px-1 py-0.5">
                Test
              </span>
            )}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
