// Explicit "import legacy customer to database" dialog.
// DOCTRINE: no silent bridging. User sees duplicate candidates, picks
// "use existing" or "create new", then the canonical uuid is returned.
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  findCustomerDuplicates, createCustomer, type DuplicateMatch,
} from "@/modules/entity-core";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { AlertTriangle, UserPlus, Link2 } from "lucide-react";

export function ImportLegacyCustomerDialog({
  open, onOpenChange, legacy, onImported,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  legacy: { legacy_id: string; name: string; phone?: string | null; email?: string | null; address?: string | null };
  onImported: (dbId: string) => void;
}) {
  const [matches, setMatches] = useState<DuplicateMatch[] | null>(null);
  const [busy, setBusy] = useState(false);
  const findDup = useServerFn(findCustomerDuplicates);
  const create = useServerFn(createCustomer);

  useEffect(() => {
    if (!open) { setMatches(null); return; }
    findDup({ data: { name: legacy.name, email: legacy.email, phone: legacy.phone } })
      .then(setMatches)
      .catch((e) => toast.error(e.message));
  }, [open, legacy.name, legacy.email, legacy.phone, findDup]);

  const useExisting = async (id: string) => {
    setBusy(true);
    try {
      const r = await create({ data: {
        name: legacy.name, email: legacy.email, phone: legacy.phone,
        on_duplicate: "use_existing", use_existing_id: id,
        legacy_source_id: legacy.legacy_id,
      } });
      toast.success("Linked to existing record");
      onImported(r.id);
      onOpenChange(false);
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  };

  const createAnyway = async () => {
    setBusy(true);
    try {
      const r = await create({ data: {
        name: legacy.name, email: legacy.email, phone: legacy.phone, address: legacy.address,
        on_duplicate: "create_anyway", legacy_source_id: legacy.legacy_id,
      } });
      toast.success("Imported as new database record");
      onImported(r.id);
      onOpenChange(false);
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Import legacy customer</DialogTitle>
          <DialogDescription>
            <span className="font-medium">{legacy.name}</span>
            {legacy.email || legacy.phone ? (
              <span className="text-muted-foreground"> · {legacy.email ?? legacy.phone}</span>
            ) : null}
          </DialogDescription>
        </DialogHeader>

        {matches === null ? (
          <p className="text-sm text-muted-foreground py-4 text-center">Searching for duplicates…</p>
        ) : matches.length > 0 ? (
          <div className="space-y-2">
            <div className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-2 text-xs">
              <AlertTriangle className="h-3.5 w-3.5 mt-0.5 text-amber-600" />
              <span>Possible existing records — pick one to link, or create new anyway.</span>
            </div>
            {matches.map((m) => (
              <button key={m.id} disabled={busy}
                onClick={() => useExisting(m.id)}
                className="w-full text-left surface rounded-xl border border-border p-2 hover:bg-secondary transition disabled:opacity-50">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-medium truncate flex-1">{m.name}</p>
                  <Badge variant="outline" className="text-[10px]">{Math.round(m.score * 100)}%</Badge>
                </div>
                <p className="text-[11px] text-muted-foreground truncate">{m.email ?? m.phone ?? "—"}</p>
                <p className="text-[10px] text-muted-foreground">matched on: {m.matched_on.join(", ")}</p>
              </button>
            ))}
          </div>
        ) : (
          <p className="text-xs text-muted-foreground py-2">No possible duplicates in the database.</p>
        )}

        <DialogFooter className="gap-2">
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={busy}>Cancel</Button>
          <Button onClick={createAnyway} disabled={busy}>
            <UserPlus className="h-4 w-4 mr-1" /> Create new anyway
          </Button>
        </DialogFooter>
        <p className="text-[10px] text-muted-foreground flex items-center gap-1 pt-1">
          <Link2 className="h-3 w-3" /> The legacy slug is stored in metadata for audit.
        </p>
      </DialogContent>
    </Dialog>
  );
}
