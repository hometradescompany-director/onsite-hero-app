// Timeline — every dated research artefact on one chronological rail.
import { useMemo } from "react";
import { Globe, Quote, HelpCircle, Activity, ArrowUpRight, GitBranch } from "lucide-react";
import { EPISTEMIC_TONE, shortDate, shortTime } from "./shared";

export interface TimelineInput {
  sources: { id: string; url: string; publisher: string | null; retrieved_at: string | null; provenance_mode: string }[];
  claims: { id: string; statement: string; epistemic_class: string; confidence: number | null; created_at: string }[];
  unknowns: { id: string; question: string; resolved: boolean | null; created_at: string }[];
  models: { id: string; scenario: string; created_at: string }[];
  candidates: { id: string; title: string; review_status: string; created_at: string }[];
  relationships: { id: string; relation: string; created_at: string }[];
}

type Kind = "source" | "claim" | "unknown" | "model" | "candidate" | "relationship";

interface Entry {
  id: string;
  kind: Kind;
  at: string;
  title: string;
  meta: string;
  tone: string;
}

const ICONS: Record<Kind, typeof Globe> = {
  source: Globe,
  claim: Quote,
  unknown: HelpCircle,
  model: Activity,
  candidate: ArrowUpRight,
  relationship: GitBranch,
};

export function TimelineView({ data, filter, onFilter }: {
  data: TimelineInput;
  filter: Kind | "all";
  onFilter: (k: Kind | "all") => void;
}) {
  const entries = useMemo<Entry[]>(() => {
    const out: Entry[] = [
      ...data.sources.map((s) => ({
        id: s.id, kind: "source" as const, at: s.retrieved_at ?? "",
        title: s.publisher || s.url,
        meta: s.provenance_mode,
        tone: "text-sky-400 border-sky-500/30 bg-sky-500/10",
      })),
      ...data.claims.map((c) => ({
        id: c.id, kind: "claim" as const, at: c.created_at,
        title: c.statement,
        meta: `${c.epistemic_class} · ${Math.round(Number(c.confidence ?? 0) * 100)}% confidence`,
        tone: EPISTEMIC_TONE[c.epistemic_class] ?? "text-muted-foreground border-border bg-muted/30",
      })),
      ...data.unknowns.map((u) => ({
        id: u.id, kind: "unknown" as const, at: u.created_at,
        title: u.question,
        meta: u.resolved ? "resolved" : "open",
        tone: "text-rose-400 border-rose-500/30 bg-rose-500/10",
      })),
      ...data.models.map((m) => ({
        id: m.id, kind: "model" as const, at: m.created_at,
        title: m.scenario, meta: "conditional trajectory",
        tone: "text-violet-400 border-violet-500/30 bg-violet-500/10",
      })),
      ...data.candidates.map((c) => ({
        id: c.id, kind: "candidate" as const, at: c.created_at,
        title: c.title, meta: `promotion · ${c.review_status}`,
        tone: "text-primary border-primary/30 bg-primary/10",
      })),
      ...data.relationships.map((r) => ({
        id: r.id, kind: "relationship" as const, at: r.created_at,
        title: r.relation, meta: "evidenced relationship",
        tone: "text-emerald-400 border-emerald-500/30 bg-emerald-500/10",
      })),
    ].filter((e) => Boolean(e.at));
    out.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
    return out;
  }, [data]);

  const shown = filter === "all" ? entries : entries.filter((e) => e.kind === filter);
  const kinds: (Kind | "all")[] = ["all", "source", "claim", "relationship", "unknown", "model", "candidate"];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5">
        {kinds.map((k) => (
          <button
            key={k}
            onClick={() => onFilter(k)}
            className={`rounded-full border px-2.5 py-1 text-[10px] capitalize transition-colors ${
              k === filter ? "border-primary/40 bg-primary/15 text-primary" : "border-border text-muted-foreground hover:bg-accent"
            }`}
          >
            {k}
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <p className="text-xs text-muted-foreground">Nothing recorded on this rail yet.</p>
      ) : (
        <ol className="relative space-y-3 border-l border-border pl-4">
          {shown.map((e) => {
            const Icon = ICONS[e.kind];
            return (
              <li key={`${e.kind}-${e.id}`} className="relative">
                <span className={`absolute -left-[22px] top-1 flex h-4 w-4 items-center justify-center rounded-full border ${e.tone}`}>
                  <Icon className="h-2.5 w-2.5" />
                </span>
                <p className="text-xs leading-snug">{e.title}</p>
                <p className="text-[10px] text-muted-foreground">
                  {shortDate(e.at)} {shortTime(e.at)} · {e.meta}
                </p>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
