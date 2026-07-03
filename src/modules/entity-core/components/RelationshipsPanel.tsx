// RelationshipsPanel — list & manage edges from/to an entity via the
// universal entity_relationships table (surfaced through knowledge_graph_edges).
import { useEffect, useState } from "react";
import { Link2, Trash2, Plus } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { listRelated, unlinkEntities, linkEntities } from "@/modules/relationships";
import type { KnowledgeGraphEdge } from "@/modules/relationships/types";
import { Button } from "@/components/ui/button";
import { LinkOrCreateDialog } from "./LinkOrCreateDialog";
import type { EntityKind, EntitySearchResult } from "../types";
import { toast } from "sonner";

export function RelationshipsPanel({
  kind, id, title = "Relationships",
  linkables = ["customer", "property", "quote", "job", "invoice"],
}: {
  kind: EntityKind; id: string; title?: string;
  linkables?: EntityKind[];
}) {
  const [edges, setEdges] = useState<KnowledgeGraphEdge[]>([]);
  const [dialogKind, setDialogKind] = useState<EntityKind | null>(null);
  const list = useServerFn(listRelated);
  const unlink = useServerFn(unlinkEntities);
  const link = useServerFn(linkEntities);

  const refresh = () => list({ data: { kind, id, direction: "both" } }).then(setEdges).catch(() => {});
  useEffect(() => { void refresh(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [kind, id]);

  const onPick = async (target: EntitySearchResult) => {
    try {
      await link({ data: {
        from_kind: kind, from_id: id,
        to_kind: target.kind, to_id: target.id,
        relation: "linked",
      } });
      toast.success(`Linked to ${target.label}`);
      setDialogKind(null);
      await refresh();
    } catch (e) { toast.error((e as Error).message); }
  };

  return (
    <section className="space-y-2">
      <div className="flex items-center justify-between px-1">
        <h2 className="text-xs uppercase tracking-wider text-muted-foreground">{title}</h2>
        <span className="text-[10px] text-muted-foreground">{edges.length}</span>
      </div>
      <div className="flex flex-wrap gap-1 px-1">
        {linkables.map((k) => (
          <Button key={k} size="sm" variant="outline" className="h-7 text-xs capitalize"
            onClick={() => setDialogKind(k)}>
            <Plus className="h-3 w-3 mr-1" /> Link {k}
          </Button>
        ))}
      </div>
      {edges.length === 0 ? (
        <p className="text-xs text-muted-foreground px-1 py-2">No relationships yet.</p>
      ) : edges.map((e) => {
        const isOutgoing = e.from_kind === kind && e.from_id === id;
        const other = isOutgoing
          ? { kind: e.to_kind, id: e.to_id }
          : { kind: e.from_kind, id: e.from_id };
        return (
          <div key={e.id} className="surface rounded-2xl border border-border p-3 flex items-center gap-2">
            <Link2 className="h-3.5 w-3.5 text-muted-foreground" />
            <div className="flex-1 min-w-0">
              <p className="text-sm truncate">
                <span className="capitalize">{other.kind}</span>
                <span className="text-muted-foreground"> · {e.relation}</span>
              </p>
              <p className="text-[10px] text-muted-foreground font-mono truncate">{other.id}</p>
            </div>
            <button className="text-muted-foreground hover:text-destructive"
              onClick={async () => { if (confirm("Unlink?")) { await unlink({ data: { id: e.id } }).catch(() => {}); void refresh(); } }}>
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
      {dialogKind && (
        <LinkOrCreateDialog
          kind={dialogKind}
          open={!!dialogKind}
          onOpenChange={(o) => { if (!o) setDialogKind(null); }}
          onPick={onPick}
        />
      )}
    </section>
  );
}
