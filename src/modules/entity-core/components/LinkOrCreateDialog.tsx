// LinkOrCreateDialog — universal "search existing, then link" modal.
// Prevents duplicates by making search-first the default. Creating a new
// record is intentionally deferred to the dedicated create screen for
// each entity kind (kept out of scope here so we don't fork validation).
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { searchEntities } from "../lib/search.functions";
import type { EntityKind, EntitySearchResult } from "../types";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Search } from "lucide-react";

export function LinkOrCreateDialog({
  kind, open, onOpenChange, onPick,
}: {
  kind: EntityKind; open: boolean;
  onOpenChange: (o: boolean) => void;
  onPick: (r: EntitySearchResult) => void;
}) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<EntitySearchResult[]>([]);
  const [busy, setBusy] = useState(false);
  const search = useServerFn(searchEntities);

  useEffect(() => {
    if (!open) { setQ(""); setResults([]); return; }
    let cancelled = false;
    setBusy(true);
    const t = setTimeout(async () => {
      try {
        const r = await search({ data: { kind, q } });
        if (!cancelled) setResults(r);
      } catch { /* ignore */ } finally { if (!cancelled) setBusy(false); }
    }, 200);
    return () => { cancelled = true; clearTimeout(t); };
  }, [q, kind, open, search]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="capitalize">Link {kind}</DialogTitle>
          <DialogDescription>Search existing records to prevent duplicates.</DialogDescription>
        </DialogHeader>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            value={q} onChange={(e) => setQ(e.target.value)}
            placeholder={`Search ${kind}s…`} className="pl-9" autoFocus
          />
        </div>
        <div className="space-y-1 max-h-72 overflow-y-auto">
          {busy && <p className="text-xs text-muted-foreground p-2">Searching…</p>}
          {!busy && results.length === 0 && (
            <p className="text-xs text-muted-foreground p-2">No matches. Create the record from its own page first, then come back here to link it.</p>
          )}
          {results.map((r) => (
            <button
              key={`${r.kind}:${r.id}`}
              onClick={() => onPick(r)}
              className="w-full text-left surface rounded-xl border border-border p-2 hover:bg-secondary transition"
            >
              <p className="text-sm font-medium truncate">{r.label}</p>
              {r.sublabel && <p className="text-[11px] text-muted-foreground truncate">{r.sublabel}</p>}
            </button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
