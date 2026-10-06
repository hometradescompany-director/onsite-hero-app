import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { PageHeader } from "@/components/PageHeader";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { listCodexDocuments } from "@/lib/codex.functions";

export const Route = createFileRoute("/_app/more/codex-corpus/")({
  head: () => ({
    meta: [
      { title: "Codex Corpus — Atlas" },
      { name: "description", content: "Search and browse every Hub Tech Codex document stored for your organisation." },
      { property: "og:title", content: "Codex Corpus — Atlas" },
      { property: "og:description", content: "The searchable Hub Tech Codex collection with provenance and supersession." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CorpusPage,
});

type Filter = "all" | "current" | "accepted" | "refused" | "superseded";

function CorpusPage() {
  const listFn = useServerFn(listCodexDocuments);
  const list = useQuery({ queryKey: ["codex-documents"], queryFn: () => listFn() });
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("current");
  const docs = list.data?.documents ?? [];

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return docs.filter((d) => {
      if (filter === "current" && d.superseded_by) return false;
      if (filter === "accepted" && (d.status !== "accepted" || d.superseded_by)) return false;
      if (filter === "refused" && d.status !== "refused") return false;
      if (filter === "superseded" && !d.superseded_by) return false;
      return !needle || d.body_json.toLowerCase().includes(needle) || (d.unit_id ?? "").includes(needle);
    });
  }, [docs, q, filter]);

  return (
    <div>
      <PageHeader title="Codex Corpus" subtitle="Every stored document · storage never grants authority" back="/more" />
      <div className="space-y-3 px-4 pb-8 pt-3">
        <div className="flex flex-wrap gap-2 text-sm">
          <Link to="/more/codex" className="text-primary underline">Submit a document</Link>
          <Link to="/more/codex-glossary" className="text-primary underline">Glossary</Link>
        </div>
        <Input aria-label="Search the Codex" placeholder="Search terms, definitions, origins…" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="flex flex-wrap gap-1">
          {(["current", "all", "accepted", "refused", "superseded"] as Filter[]).map((f) => (
            <Button key={f} size="sm" variant={filter === f ? "default" : "outline"} onClick={() => setFilter(f)}>{f}</Button>
          ))}
        </div>
        {list.isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
        {!list.isLoading && shown.length === 0 && <p className="text-sm text-muted-foreground">No documents match.</p>}
        {shown.map((d) => {
          let definition = "";
          try { definition = String((JSON.parse(d.body_json) as { definition?: unknown }).definition ?? ""); } catch { /* typed below */ }
          return (
            <Link key={d.id} to="/more/codex-corpus/$id" params={{ id: d.id }} className="block rounded-md border p-3 hover:bg-muted">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-sm">{d.unit_id ?? "(no unit id)"}</span>
                {d.superseded_by ? <Badge variant="secondary">superseded</Badge> : d.status === "accepted" ? <Badge>accepted</Badge> : <Badge variant="destructive">refused</Badge>}
              </div>
              {definition && <p className="mt-1 line-clamp-2 text-xs">{definition}</p>}
              <p className="text-[11px] text-muted-foreground">{d.origin_system ?? "origin unknown"} · {new Date(d.created_at).toLocaleString()}</p>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
