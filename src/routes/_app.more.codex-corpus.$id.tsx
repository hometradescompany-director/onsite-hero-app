import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/PageHeader";
import { HtcCard } from "@/components/htc";
import { Badge } from "@/components/ui/badge";
import { getCodexDocument } from "@/lib/codex.functions";

export const Route = createFileRoute("/_app/more/codex-corpus/$id")({
  head: () => ({
    meta: [
      { title: "Codex Document — Atlas" },
      { name: "description", content: "One Hub Tech Codex document with its provenance, refusal reasons and supersession history." },
      { property: "og:title", content: "Codex Document — Atlas" },
      { property: "og:description", content: "A single Codex entry and where it came from." },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: DocPage,
});

function DocPage() {
  const { id } = Route.useParams();
  const getFn = useServerFn(getCodexDocument);
  const q = useQuery({ queryKey: ["codex-document", id], queryFn: () => getFn({ data: { id } }) });
  const d = q.data?.document;

  return (
    <div>
      <PageHeader title={d?.unit_id ?? "Codex document"} subtitle="Vocabulary and provenance · no authority" back="/more/codex-corpus" />
      <div className="space-y-3 px-4 pb-8 pt-3 text-sm">
        {q.isLoading && <p className="text-muted-foreground">Loading…</p>}
        {!q.isLoading && !d && <p className="text-muted-foreground">Not found in your organisation.</p>}
        {d && (
          <>
            <HtcCard className="space-y-1 p-3">
              <div className="flex items-center gap-2">
                {d.superseded_by ? <Badge variant="secondary">superseded</Badge> : d.status === "accepted" ? <Badge>accepted</Badge> : <Badge variant="destructive">refused</Badge>}
                <span className="text-xs text-muted-foreground">{d.contract_version}</span>
              </div>
              <p className="break-all text-[11px] text-muted-foreground">Fingerprint {d.content_hash}</p>
              {d.refusal_reasons.length > 0 && <ul className="list-disc pl-5 text-destructive">{d.refusal_reasons.map((r) => <li key={r}>{r}</li>)}</ul>}
              {d.supersedes_id && <p>Corrects <Link className="text-primary underline" to="/more/codex-corpus/$id" params={{ id: d.supersedes_id }}>an earlier version</Link>.</p>}
              {d.superseded_by && <p>Replaced by <Link className="text-primary underline" to="/more/codex-corpus/$id" params={{ id: d.superseded_by }}>a newer version</Link>.</p>}
            </HtcCard>
            <HtcCard className="p-3">
              <p className="mb-1 font-medium">Provenance</p>
              {d.provenance_json ? <pre className="overflow-auto text-xs">{d.provenance_json}</pre> : <p className="text-muted-foreground">Absent — a refused document's provenance is not trusted.</p>}
            </HtcCard>
            <HtcCard className="p-3">
              <p className="mb-1 font-medium">Recorded events</p>
              {(q.data?.events ?? []).length === 0 ? <p className="text-muted-foreground">None recorded.</p> : (
                <ul className="text-xs">{q.data!.events.map((e) => <li key={e.name + e.occurred_at}>{e.name} · {new Date(e.occurred_at).toLocaleString()}</li>)}</ul>
              )}
            </HtcCard>
            <HtcCard className="p-3">
              <p className="mb-1 font-medium">Document</p>
              <pre className="overflow-auto text-xs">{d.body_json}</pre>
            </HtcCard>
          </>
        )}
      </div>
    </div>
  );
}
