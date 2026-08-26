// Audit timeline for the four separated ontology relations.
//
// Renders every FOUNDED_BY, PARENT_PROVENANCE, STEWARDED_BY and
// LEGAL_OWNER_OF_ASSET entry with its assertion timestamp, source and evidence
// links. Absence is typed: an entry with no assertion record is shown as
// not-yet-declared rather than dated or hidden.
import { useMemo, useState } from "react";
import { HtcCard, SectionHeader } from "@/components/htc";
import { Chip } from "./primitives";
import { cn } from "@/lib/utils";
import { nodeLabel } from "@/modules/software/registry";
import {
  AUDITED_RELATION_KINDS,
  AUDIT_LIMITS,
  RELATION_DISPLAY,
  auditTimeline,
  type AuditedRelationKind,
} from "@/modules/software/ontology-audit";

const KIND_TONE: Record<AuditedRelationKind, string> = {
  "founded-by": "text-sky-400 border-sky-500/30 bg-sky-500/10",
  "parent-provenance": "text-fuchsia-400 border-fuchsia-500/30 bg-fuchsia-500/10",
  "stewarded-by": "text-emerald-400 border-emerald-500/30 bg-emerald-500/10",
  "legal-owner-of-asset": "text-amber-400 border-amber-500/30 bg-amber-500/10",
};

export function OntologyAuditTimeline() {
  const [kind, setKind] = useState<AuditedRelationKind | "all">("all");
  const entries = useMemo(() => auditTimeline(), []);
  const rows = kind === "all" ? entries : entries.filter((e) => e.kind === kind);

  return (
    <section>
      <SectionHeader eyebrow="Assertion provenance" title="Ontology audit timeline" />
      <HtcCard variant="glass" className="p-4 space-y-3">
        <p className="text-[11.5px] leading-relaxed text-muted-foreground">
          When each separated relationship was asserted, by what source, and on what evidence.
          Reading one entry never licenses inferring another relation kind for the same pair.
        </p>

        <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
          {(["all", ...AUDITED_RELATION_KINDS] as const).map((k) => (
            <button
              key={k}
              onClick={() => setKind(k as AuditedRelationKind | "all")}
              className={cn(
                "shrink-0 rounded-lg border px-2.5 py-1.5 text-[10.5px] font-semibold transition",
                kind === k
                  ? "border-primary/40 bg-primary/10 text-primary"
                  : "border-border/60 text-muted-foreground hover:text-foreground",
              )}
            >
              {k === "all" ? "All" : RELATION_DISPLAY[k]}
            </button>
          ))}
        </div>

        <ol className="space-y-2">
          {rows.map((e) => (
            <li key={e.id} className="rounded-lg border border-border/60 p-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <Chip className={KIND_TONE[e.kind]}>{RELATION_DISPLAY[e.kind]}</Chip>
                <span className="text-[12px] font-semibold">{nodeLabel(e.from)}</span>
                <span className="text-[11px] text-muted-foreground">→</span>
                <span className="text-[12px] font-semibold">{nodeLabel(e.to)}</span>
                <Chip className="ml-auto">{e.confidence}</Chip>
              </div>

              <p className="mt-1.5 text-[11px] text-muted-foreground">
                {e.at ? (
                  <>Asserted {e.at.replace("T", " ").slice(0, 16)} UTC</>
                ) : (
                  <span className="text-amber-400">
                    Assertion record absent · {e.absence ?? "status-unknown"}
                  </span>
                )}
              </p>
              {e.source && <p className="mt-1 text-[11.5px] leading-snug">{e.source}</p>}
              {e.note && <p className="mt-1 text-[11px] italic text-muted-foreground">{e.note}</p>}

              {e.evidence.length > 0 && (
                <ul className="mt-1.5 space-y-0.5">
                  {e.evidence.map((ev) => (
                    <li key={ev} className="text-[10.5px] font-mono text-muted-foreground break-all">
                      · {ev}
                    </li>
                  ))}
                </ul>
              )}

              {e.episodes.length > 0 && (
                <div className="mt-2 border-t border-border/50 pt-2">
                  <p className="text-[10.5px] font-semibold uppercase tracking-wide text-muted-foreground">
                    Lifecycle episodes
                  </p>
                  <ol className="mt-1 space-y-1">
                    {e.episodes.map((ep) => (
                      <li key={ep.id} className="text-[11px] leading-snug">
                        <span className="flex flex-wrap items-center gap-1.5">
                          <Chip
                            className={
                              ep.carriesResponsibility
                                ? "text-emerald-400 border-emerald-500/30 bg-emerald-500/10"
                                : undefined
                            }
                          >
                            {ep.state}
                          </Chip>
                          <span className="text-muted-foreground">{ep.at.slice(0, 10)}</span>
                          {ep.supersedes && (
                            <span className="text-[10px] font-mono text-muted-foreground">
                              supersedes {ep.supersedes}
                            </span>
                          )}
                          {ep.successorId && (
                            <span className="text-[10px] text-muted-foreground">
                              successor {nodeLabel(ep.successorId)}
                            </span>
                          )}
                        </span>
                        <span className="block italic text-muted-foreground">{ep.reason}</span>
                        <span className="block text-[10px] font-mono text-muted-foreground break-all">
                          {ep.source}
                        </span>
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </li>
          ))}
        </ol>

        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Limits
          </p>
          <ul className="mt-1 space-y-0.5">
            {AUDIT_LIMITS.map((l) => (
              <li key={l} className="text-[10.5px] text-muted-foreground leading-snug">· {l}</li>
            ))}
          </ul>
        </div>
      </HtcCard>
    </section>
  );
}
