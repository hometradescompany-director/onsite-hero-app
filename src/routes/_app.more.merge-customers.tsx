// Customer merge — admin utility.
//
// Search two customers, preview them, then run merge_customers() which
// moves every dependent row (quotes/jobs/invoices/comms/props/notes/
// attachments/relationships) to the target, archives the source, and
// emits `entity.merged`.
//
// Future: property/quote merge should live alongside this page.
import { pageHead } from "@/lib/site";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, ArrowRight, GitMerge, Loader2, Search } from "lucide-react";
import { toast } from "sonner";
import { searchEntities, mergeCustomers, type MergeResult } from "@/modules/entity-core";

export const Route = createFileRoute("/_app/more/merge-customers")({
  head: () => pageHead("Merge customers", "Find duplicate customer records and merge them safely."),
  component: MergeCustomersPage,
});

type Candidate = { id: string; label: string; sublabel?: string | null };

function MergeCustomersPage() {
  const search = useServerFn(searchEntities);
  const merge = useServerFn(mergeCustomers);

  const [sourceQ, setSourceQ] = useState("");
  const [targetQ, setTargetQ] = useState("");
  const [sourceHits, setSourceHits] = useState<Candidate[]>([]);
  const [targetHits, setTargetHits] = useState<Candidate[]>([]);
  const [source, setSource] = useState<Candidate | null>(null);
  const [target, setTarget] = useState<Candidate | null>(null);
  const [merging, setMerging] = useState(false);
  const [lastResult, setLastResult] = useState<MergeResult | null>(null);

  const runSearch = async (q: string, setter: (c: Candidate[]) => void) => {
    if (!q.trim()) return setter([]);
    try {
      const res = await search({ data: { kind: "customer", q, limit: 8 } });
      setter(res.map((r) => ({ id: r.id, label: r.label, sublabel: r.sublabel })));
    } catch (e) { toast.error((e as Error).message); }
  };

  const doMerge = async () => {
    if (!source || !target) return;
    if (source.id === target.id) return toast.error("Pick two different customers");
    if (!confirm(`Merge "${source.label}" INTO "${target.label}"?\nSource will be archived. This cannot be undone from the UI.`))
      return;
    setMerging(true);
    try {
      const res = await merge({ data: { source_id: source.id, target_id: target.id } });
      setLastResult(res);
      toast.success("Merge complete");
      setSource(null); setTarget(null); setSourceQ(""); setTargetQ("");
      setSourceHits([]); setTargetHits([]);
    } catch (e) { toast.error((e as Error).message); }
    finally { setMerging(false); }
  };

  return (
    <div className="pb-16">
      <PageHeader title="Merge customers" subtitle="Admin only · moves everything, archives duplicate" back="/more" />
      <div className="px-4 pt-4 space-y-4">
        <div className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/5 p-3 text-xs">
          <AlertTriangle className="h-3.5 w-3.5 mt-0.5 text-amber-600" />
          <span>The <b>source</b> is archived. All quotes, jobs, invoices, notes, files, relationships, communications and property links move to the <b>target</b>. An <code>entity.merged</code> event is recorded.</span>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-[1fr_auto_1fr] md:items-start">
          <Picker title="Source (will be archived)" q={sourceQ} setQ={setSourceQ}
            hits={sourceHits} onSearch={() => runSearch(sourceQ, setSourceHits)}
            selected={source} onSelect={setSource} tone="danger" />
          <div className="hidden md:flex items-center justify-center pt-8"><ArrowRight className="h-5 w-5 text-muted-foreground" /></div>
          <Picker title="Target (canonical, kept)" q={targetQ} setQ={setTargetQ}
            hits={targetHits} onSearch={() => runSearch(targetQ, setTargetHits)}
            selected={target} onSelect={setTarget} tone="success" />
        </div>

        <Button className="w-full" disabled={!source || !target || merging} onClick={doMerge}>
          {merging ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <GitMerge className="h-4 w-4 mr-2" />}
          Merge {source ? `"${source.label}"` : "…"} → {target ? `"${target.label}"` : "…"}
        </Button>

        {lastResult && (
          <div className="surface rounded-2xl border border-border p-3 space-y-1">
            <p className="text-xs font-medium">Last merge moved:</p>
            <div className="flex flex-wrap gap-1">
              {Object.entries(lastResult.moved).map(([k, v]) => (
                <Badge key={k} variant="outline" className="text-[10px]">{k}: {v as number}</Badge>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function Picker({ title, q, setQ, hits, onSearch, selected, onSelect, tone }: {
  title: string; q: string; setQ: (s: string) => void;
  hits: Candidate[]; onSearch: () => void;
  selected: Candidate | null; onSelect: (c: Candidate | null) => void;
  tone: "danger" | "success";
}) {
  const border = tone === "danger" ? "border-destructive/40" : "border-emerald-500/40";
  return (
    <div className={`surface rounded-2xl border ${border} p-3 space-y-2`}>
      <p className="text-xs font-medium">{title}</p>
      {selected ? (
        <div className="rounded-lg border border-border bg-secondary/50 p-2 flex items-start gap-2">
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium truncate">{selected.label}</p>
            <p className="text-[11px] text-muted-foreground truncate">{selected.sublabel ?? selected.id.slice(0, 8)}</p>
          </div>
          <Button size="sm" variant="ghost" onClick={() => onSelect(null)}>Change</Button>
        </div>
      ) : (
        <>
          <div className="flex gap-2">
            <Input value={q} onChange={(e) => setQ(e.target.value)}
              placeholder="Search customers…"
              onKeyDown={(e) => e.key === "Enter" && onSearch()} />
            <Button size="sm" variant="outline" aria-label="Search customers" onClick={onSearch}><Search className="h-4 w-4" /></Button>
          </div>
          <div className="space-y-1 max-h-64 overflow-auto">
            {hits.map((h) => (
              <button key={h.id} onClick={() => onSelect(h)}
                className="w-full text-left rounded-lg border border-border bg-card hover:bg-secondary p-2">
                <p className="text-sm font-medium truncate">{h.label}</p>
                <p className="text-[11px] text-muted-foreground truncate">{h.sublabel ?? h.id.slice(0, 8)}</p>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
