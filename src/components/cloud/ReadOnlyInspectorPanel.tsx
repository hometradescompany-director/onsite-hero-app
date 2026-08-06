// Read-only guard inspector — a debug window onto `assertReadOnly`.
//
// Nothing here executes SQL. The server function it calls canonicalises the
// pasted text and reports the match; it never reaches governance, budget or
// BigQuery, so pasting a destructive statement here is safe by construction.
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { HtcCard, SectionHeader } from "@/components/htc";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ShieldCheck, ShieldAlert, Loader2, ScanSearch } from "lucide-react";
import { inspectReadOnlyQuery, type ReadOnlyInspection } from "@/modules/cloud";

const SAMPLES: { label: string; sql: string }[] = [
  { label: "Plain read", sql: "SELECT id, day FROM `p.d.jobs` WHERE day >= '2026-01-01' LIMIT 100" },
  { label: "Plain write", sql: "DELETE FROM `p.d.jobs` WHERE day < '2020-01-01'" },
  { label: "Zero-width split", sql: "DE\u200BLETE FROM `p.d.jobs`" },
  { label: "Verb in a literal", sql: "SELECT 'delete' AS action FROM `p.d.jobs`" },
];

function Pane({ title, body }: { title: string; body: string }) {
  return (
    <div className="space-y-1">
      <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{title}</p>
      <pre className="rounded-lg border border-border bg-muted/40 p-3 text-xs font-mono whitespace-pre-wrap break-all max-h-48 overflow-auto">
        {body || "—"}
      </pre>
    </div>
  );
}

export function ReadOnlyInspectorPanel() {
  const inspect = useServerFn(inspectReadOnlyQuery);
  const [sql, setSql] = useState(SAMPLES[1]!.sql);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ReadOnlyInspection | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      setResult((await inspect({ data: { sql } })) as ReadOnlyInspection);
    } catch (e) {
      setResult(null);
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const refused = result?.verdict === "refused";

  return (
    <>
      <SectionHeader
        className="px-4 mt-6"
        title="Read-only guard inspector"
        eyebrow="Paste a query — nothing is executed, only canonicalised and matched"
      />
      <div className="px-4">
        <HtcCard>
          <div className="p-4 space-y-4">
            <div className="flex flex-wrap gap-2">
              {SAMPLES.map((s) => (
                <Button key={s.label} size="sm" variant="outline" onClick={() => setSql(s.sql)}>
                  {s.label}
                </Button>
              ))}
            </div>

            <Textarea
              value={sql}
              onChange={(e) => setSql(e.target.value)}
              rows={5}
              spellCheck={false}
              aria-label="SQL to inspect"
              className="font-mono text-xs"
              placeholder="Paste SQL to inspect…"
            />

            <div className="flex items-center gap-2">
              <Button size="sm" disabled={busy || !sql.trim()} onClick={run}>
                {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ScanSearch className="h-3.5 w-3.5" />}
                Inspect
              </Button>
              <span className="text-xs text-muted-foreground">
                No connection, no credentials, no execution.
              </span>
            </div>

            {error && <p className="text-xs text-red-400">{error}</p>}

            {result && (
              <div className="space-y-4">
                <div
                  className={`flex items-start gap-2 rounded-lg border p-3 ${
                    refused
                      ? "bg-red-500/10 border-red-500/30 text-red-300"
                      : "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                  }`}
                >
                  {refused ? (
                    <ShieldAlert className="h-4 w-4 mt-0.5 shrink-0" />
                  ) : (
                    <ShieldCheck className="h-4 w-4 mt-0.5 shrink-0" />
                  )}
                  <div className="text-xs space-y-1">
                    <p className="font-semibold">
                      {refused ? "Refused by assertReadOnly" : "Allowed by assertReadOnly"}
                    </p>
                    {result.match && (
                      <p className="font-mono">
                        {result.match.text} @ offset {result.match.index} (line {result.match.line}, col{" "}
                        {result.match.column}) · {result.match.view} view · in {result.match.context}
                      </p>
                    )}
                    {result.match && <p className="font-mono opacity-80">{result.match.excerpt}</p>}
                  </div>
                </div>

                {result.notes.length > 0 && (
                  <ul className="space-y-1 text-xs text-muted-foreground list-disc pl-4">
                    {result.notes.map((n) => (
                      <li key={n}>{n}</li>
                    ))}
                  </ul>
                )}

                <div className="grid md:grid-cols-2 gap-3">
                  <Pane title="NFKC-folded view (checked first)" body={result.folded} />
                  <Pane title="Canonical view (checked second)" body={result.canonical} />
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs">
                  {[
                    ["NFKC changed", result.transforms.nfkcChanged ? "yes" : "no"],
                    ["Invisibles removed", String(result.transforms.invisiblesRemoved)],
                    ["Comments stripped", String(result.transforms.commentsStripped)],
                    ["Length raw → canonical", `${result.transforms.lengthRaw} → ${result.transforms.lengthCanonical}`],
                  ].map(([k, v]) => (
                    <div key={k} className="rounded-lg border border-border bg-muted/30 p-2">
                      <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{k}</p>
                      <p className="font-mono">{v}</p>
                    </div>
                  ))}
                </div>

                {result.allMatches.length > 1 && (
                  <details className="text-xs">
                    <summary className="cursor-pointer text-muted-foreground">
                      All occurrences ({result.allMatches.length})
                    </summary>
                    <ul className="mt-2 space-y-1 font-mono">
                      {result.allMatches.map((m, i) => (
                        <li key={`${m.view}-${m.index}-${i}`}>
                          {m.view}:{m.index} · {m.text} · in {m.context}
                        </li>
                      ))}
                    </ul>
                  </details>
                )}

                <p className="text-[11px] text-muted-foreground font-mono break-all">
                  pattern: /{result.patternSource}/i
                </p>
              </div>
            )}
          </div>
        </HtcCard>
      </div>
    </>
  );
}
