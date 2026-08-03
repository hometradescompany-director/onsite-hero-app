// Evidence view — every claim and relationship traced back to its sources,
// with unevidenced items surfaced first as an uncertainty signal.
import { useMemo } from "react";
import { AlertTriangle, Link2 } from "lucide-react";
import { BAND_TONE, EPISTEMIC_TONE, bandOf, shortDate } from "./shared";

export interface EvidenceInput {
  sources: { id: string; url: string; publisher: string | null; retrieved_at: string | null; inspected: boolean | null }[];
  claims: { id: string; statement: string; epistemic_class: string; confidence: number | null; superseded_by: string | null }[];
  relationships: { id: string; relation: string; from_id: string; to_id: string }[];
  evidence: { id: string; source_id: string; target_kind: string; target_id: string; excerpt: string | null }[];
  identityLabels: Map<string, string>;
}

export function EvidenceView({ data }: { data: EvidenceInput }) {
  const bySource = useMemo(() => {
    const m = new Map<string, string>();
    for (const s of data.sources) m.set(s.id, s.publisher || s.url);
    return m;
  }, [data.sources]);

  const linksByTarget = useMemo(() => {
    const m = new Map<string, EvidenceInput["evidence"]>();
    for (const e of data.evidence) {
      const list = m.get(e.target_id) ?? [];
      list.push(e);
      m.set(e.target_id, list);
    }
    return m;
  }, [data.evidence]);

  const rows = useMemo(() => {
    const claimRows = data.claims.map((c) => ({
      id: c.id,
      kind: "claim" as const,
      title: c.statement,
      badge: c.epistemic_class,
      badgeTone: EPISTEMIC_TONE[c.epistemic_class] ?? BAND_TONE.low,
      confidence: Number(c.confidence ?? 0),
      superseded: Boolean(c.superseded_by),
      links: linksByTarget.get(c.id) ?? [],
    }));
    const relRows = data.relationships.map((r) => ({
      id: r.id,
      kind: "relationship" as const,
      title: `${data.identityLabels.get(r.from_id) ?? "?"} ${r.relation} ${data.identityLabels.get(r.to_id) ?? "?"}`,
      badge: "relationship",
      badgeTone: "text-emerald-400 border-emerald-500/30 bg-emerald-500/10",
      confidence: null as number | null,
      superseded: false,
      links: linksByTarget.get(r.id) ?? [],
    }));
    return [...claimRows, ...relRows].sort((a, b) => a.links.length - b.links.length);
  }, [data.claims, data.relationships, data.identityLabels, linksByTarget]);

  const unevidenced = rows.filter((r) => r.links.length === 0).length;
  const uninspected = data.sources.filter((s) => !s.inspected).length;

  if (rows.length === 0) {
    return <p className="text-xs text-muted-foreground">No claims or relationships to trace yet.</p>;
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-2 text-center">
        {[
          { label: "Sources", value: data.sources.length },
          { label: "Evidence links", value: data.evidence.length },
          { label: "Unevidenced", value: unevidenced },
        ].map((s) => (
          <div key={s.label} className="rounded-xl border border-border bg-background/50 px-2 py-2">
            <p className="text-sm font-semibold">{s.value}</p>
            <p className="text-[10px] text-muted-foreground">{s.label}</p>
          </div>
        ))}
      </div>

      {(unevidenced > 0 || uninspected > 0) && (
        <p className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-400">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          {unevidenced > 0 && <span>{unevidenced} item(s) carry no evidence link. </span>}
          {uninspected > 0 && <span>{uninspected} source(s) not yet inspected.</span>}
        </p>
      )}

      <ul className="space-y-2">
        {rows.map((r) => (
          <li key={`${r.kind}-${r.id}`} className="rounded-xl border border-border bg-background/40 p-3">
            <div className="flex items-start gap-2">
              <p className="flex-1 text-xs leading-snug">
                {r.title}
                {r.superseded && <span className="ml-1 text-[10px] text-muted-foreground">· superseded</span>}
              </p>
              <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] ${r.badgeTone}`}>{r.badge}</span>
            </div>
            {r.confidence !== null && (
              <div className="mt-2 flex items-center gap-2">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted/40">
                  <div
                    className={`h-full rounded-full ${
                      bandOf(r.confidence) === "high" ? "bg-emerald-500/70"
                        : bandOf(r.confidence) === "moderate" ? "bg-amber-500/70" : "bg-muted-foreground/50"
                    }`}
                    style={{ width: `${Math.round(r.confidence * 100)}%` }}
                  />
                </div>
                <span className="text-[10px] text-muted-foreground">{Math.round(r.confidence * 100)}%</span>
              </div>
            )}
            <ul className="mt-2 space-y-1">
              {r.links.length === 0 ? (
                <li className="text-[10px] text-amber-400">No source traced.</li>
              ) : (
                r.links.map((l) => (
                  <li key={l.id} className="flex items-start gap-1.5 text-[10px] text-muted-foreground">
                    <Link2 className="mt-0.5 h-3 w-3 shrink-0" />
                    <span>
                      {bySource.get(l.source_id) ?? l.source_id}
                      {l.excerpt ? ` — “${l.excerpt}”` : ""}
                    </span>
                  </li>
                ))
              )}
            </ul>
          </li>
        ))}
      </ul>

      <div className="pt-1">
        <p className="mb-1 text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Source register</p>
        <ul className="space-y-1">
          {data.sources.map((s) => (
            <li key={s.id} className="flex items-center gap-2 text-[11px]">
              <span className="flex-1 truncate">{s.publisher || s.url}</span>
              <span className="text-[10px] text-muted-foreground">{shortDate(s.retrieved_at)}</span>
              <span className={`rounded-full border px-1.5 py-0.5 text-[9px] ${s.inspected ? BAND_TONE.high : BAND_TONE.low}`}>
                {s.inspected ? "inspected" : "unread"}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
