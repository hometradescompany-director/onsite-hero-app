import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/PageHeader";
import { HtcCard } from "@/components/htc";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { CODEX_DOCUMENT_TEMPLATE, validateCodexDocumentBody } from "@/contracts/hub-tech-codex/validate";
import { getCodexDocument, listCodexDocuments, submitCodexDocument, type CodexDocumentRow } from "@/lib/codex.functions";

export const Route = createFileRoute("/_app/more/codex")({
  head: () => ({
    meta: [
      { title: "Hub Tech Codex — Atlas" },
      { name: "description", content: "Submit, validate and store Hub Tech Codex documents against the hub-tech-codex/v1 contract." },
      { property: "og:title", content: "Hub Tech Codex — Atlas" },
      { property: "og:description", content: "Codex documents with provenance, typed refusal and supersession history." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CodexPage,
});

function parseJson(text: string): { value: unknown; error: string | null } {
  try {
    return { value: JSON.parse(text), error: null };
  } catch (e) {
    return { value: null, error: `Not valid JSON: ${(e as Error).message}` };
  }
}

function statusBadge(doc: CodexDocumentRow) {
  if (doc.superseded_by) return <Badge variant="secondary">superseded</Badge>;
  return doc.status === "accepted" ? <Badge>accepted</Badge> : <Badge variant="destructive">refused</Badge>;
}

function CodexPage() {
  const [tab, setTab] = useState("submit");
  const [selected, setSelected] = useState<string | null>(null);
  const [text, setText] = useState(JSON.stringify(CODEX_DOCUMENT_TEMPLATE, null, 2));
  const [supersedesId, setSupersedesId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const qc = useQueryClient();
  const submitFn = useServerFn(submitCodexDocument);
  const listFn = useServerFn(listCodexDocuments);
  const getFn = useServerFn(getCodexDocument);

  const list = useQuery({ queryKey: ["codex-documents"], queryFn: () => listFn() });
  const detail = useQuery({
    queryKey: ["codex-document", selected],
    queryFn: () => getFn({ data: { id: selected! } }),
    enabled: !!selected,
  });

  const preview = useMemo(() => {
    const parsed = parseJson(text);
    if (parsed.error) return { ok: false, reasons: [parsed.error] };
    return validateCodexDocumentBody(parsed.value);
  }, [text]);

  async function submit() {
    const parsed = parseJson(text);
    if (parsed.error) return toast.error(parsed.error);
    setBusy(true);
    try {
      const res = await submitFn({ data: { body: parsed.value, supersedesId } });
      if ("error" in res) return toast.error(res.error);
      toast[res.status === "accepted" ? "success" : "warning"](
        res.duplicate ? "Already stored — showing the existing record." : `Stored as ${res.status}.`,
      );
      setSupersedesId(null);
      await qc.invalidateQueries({ queryKey: ["codex-documents"] });
      setSelected(res.id);
      setTab("detail");
    } finally {
      setBusy(false);
    }
  }

  function startCorrection(doc: CodexDocumentRow) {
    setText(JSON.stringify(doc.body, null, 2));
    setSupersedesId(doc.id);
    setTab("submit");
  }

  const docs = list.data?.documents ?? [];
  const d = detail.data?.document;

  return (
    <div className="space-y-4 p-4">
      <PageHeader title="Hub Tech Codex" subtitle="Vocabulary and provenance only — storing a document never grants authority." />
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="submit">Submit</TabsTrigger>
          <TabsTrigger value="documents">Documents ({docs.length})</TabsTrigger>
          <TabsTrigger value="detail" disabled={!selected}>Detail</TabsTrigger>
        </TabsList>

        <TabsContent value="submit" className="space-y-3">
          {supersedesId && (
            <HtcCard className="p-3 text-sm">
              Correcting an earlier document. The original stays on record and will show as superseded.{" "}
              <Button variant="link" size="sm" onClick={() => setSupersedesId(null)}>Cancel correction</Button>
            </HtcCard>
          )}
          <Textarea
            aria-label="Codex document JSON"
            value={text}
            onChange={(e) => setText(e.target.value)}
            className="min-h-[360px] font-mono text-xs"
          />
          <HtcCard className="p-3 text-sm">
            {preview.ok ? (
              <p>Passes the hub-tech-codex/v1 contract (preview — the server re-checks on submit).</p>
            ) : (
              <>
                <p className="font-medium">Would be stored as refused, with these reasons:</p>
                <ul className="list-disc pl-5">{preview.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
              </>
            )}
          </HtcCard>
          <div className="flex gap-2">
            <Button onClick={submit} disabled={busy}>{busy ? "Submitting…" : "Submit"}</Button>
            <Button variant="outline" onClick={() => setText(JSON.stringify(CODEX_DOCUMENT_TEMPLATE, null, 2))}>Reset to example</Button>
          </div>
        </TabsContent>

        <TabsContent value="documents" className="space-y-2">
          {list.isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
          {!list.isLoading && docs.length === 0 && <p className="text-sm text-muted-foreground">No Codex documents in this organisation yet.</p>}
          {docs.map((doc) => (
            <button
              key={doc.id}
              type="button"
              onClick={() => { setSelected(doc.id); setTab("detail"); }}
              className="block w-full rounded-md border p-3 text-left hover:bg-muted focus-visible:outline focus-visible:outline-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-sm">{doc.unit_id ?? "(no unit id)"}</span>
                {statusBadge(doc)}
              </div>
              <div className="text-xs text-muted-foreground">
                {String(doc.provenance?.["origin_system"] ?? "origin unknown")} · {new Date(doc.created_at).toLocaleString()}
              </div>
            </button>
          ))}
        </TabsContent>

        <TabsContent value="detail" className="space-y-3">
          {detail.isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
          {d && (
            <>
              <HtcCard className="space-y-2 p-3 text-sm">
                <div className="flex items-center justify-between"><span className="font-mono">{d.unit_id}</span>{statusBadge(d)}</div>
                <div>Contract: {d.contract_version}</div>
                <div className="break-all text-xs text-muted-foreground">Fingerprint: {d.content_hash}</div>
                {d.refusal_reasons.length > 0 && (
                  <ul className="list-disc pl-5 text-destructive">{d.refusal_reasons.map((r) => <li key={r}>{r}</li>)}</ul>
                )}
                {!d.superseded_by && <Button size="sm" variant="outline" onClick={() => startCorrection(d)}>Submit a correction</Button>}
              </HtcCard>
              <HtcCard className="p-3 text-sm">
                <p className="mb-1 font-medium">Provenance</p>
                <pre className="overflow-auto text-xs">{d.provenance ? JSON.stringify(d.provenance, null, 2) : "Not recorded — the document was refused before provenance could be trusted."}</pre>
              </HtcCard>
              <HtcCard className="p-3 text-sm">
                <p className="mb-1 font-medium">History</p>
                <ul className="space-y-1 text-xs">
                  {(detail.data?.events ?? []).map((e, i) => <li key={i}>{new Date(e.occurred_at).toLocaleString()} — {e.name}</li>)}
                  {(detail.data?.history ?? []).filter((h) => h.id !== d.id).map((h) => (
                    <li key={h.id}>
                      <button type="button" className="underline" onClick={() => setSelected(h.id)}>
                        {h.id === d.supersedes_id ? "Earlier version" : "Newer version"} ({h.status})
                      </button>
                    </li>
                  ))}
                </ul>
              </HtcCard>
              <HtcCard className="p-3"><pre className="overflow-auto text-xs">{JSON.stringify(d.body, null, 2)}</pre></HtcCard>
            </>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
