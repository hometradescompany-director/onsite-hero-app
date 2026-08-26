// Software Hub — stewardship continuity + episode controls.
//
// Episodes are declared provenance, not user rows. These controls therefore
// compose a *candidate* episode, validate it against the same ladder the
// declared ledger is validated with, and emit the exact declaration to append.
// Nothing is written silently, nothing prior is edited, and an illegal
// transition can never be produced — refusals are shown with their reason.
import { useMemo, useState } from "react";
import { Check, Copy, Lock, ShieldCheck, TriangleAlert } from "lucide-react";
import { HtcCard, SectionHeader } from "@/components/htc";
import { Chip } from "./primitives";
import { cn } from "@/lib/utils";
import { useAuth } from "@/features/auth/AuthProvider";
import { nodeLabel } from "@/modules/software/registry";
import { ONTOLOGY_ACTORS } from "@/modules/software/identity-ontology";
import {
  LIFECYCLE_LIMITS,
  STEWARDSHIP_EPISODES,
  allowedNextStates,
  continuityViews,
  draftEpisode,
  episodeDeclarationSource,
  stateDefinition,
  type StewardshipEpisode,
  type StewardshipState,
} from "@/modules/software/stewardship-lifecycle";
import {
  AUTHORITY_LIMITS,
  STEWARDSHIP_ACTION_MATRIX,
  actionForTransition,
  permitsTransition,
} from "@/modules/software/stewardship-authority";
import {
  createSessionTransitionBoundary,
  requestStewardshipTransition,
  TRANSITION_BOUNDARY_LIMITS,
  type TransitionAuditRecord,
} from "@/modules/software/stewardship-transition";
import { classifyEventId } from "@/modules/software/event-identity";
import type { ProvenanceConfidence } from "@/modules/software/types";

const STATE_TONE: Record<StewardshipState | "unknown", string> = {
  proposed: "text-sky-400 border-sky-500/30 bg-sky-500/10",
  active: "text-emerald-400 border-emerald-500/30 bg-emerald-500/10",
  suspended: "text-amber-400 border-amber-500/30 bg-amber-500/10",
  transferred: "text-fuchsia-400 border-fuchsia-500/30 bg-fuchsia-500/10",
  relinquished: "text-muted-foreground border-border/60 bg-muted/20",
  ended: "text-muted-foreground border-border/60 bg-muted/20",
  unknown: "text-amber-400 border-amber-500/30 bg-amber-500/10",
};

const CONFIDENCES: ProvenanceConfidence[] = ["declared", "observed", "inferred", "mocked"];

export function StewardshipContinuityPanel() {
  // Session-local candidate episodes. Appended to the declared ledger for
  // projection only — the durable record is the declaration source below.
  const [drafts, setDrafts] = useState<StewardshipEpisode[]>([]);
  const ledger = useMemo(() => [...STEWARDSHIP_EPISODES, ...drafts], [drafts]);
  const views = useMemo(() => continuityViews(ledger), [ledger]);

  const [pairKey, setPairKey] = useState(
    views[0] ? `${views[0].subjectId}::${views[0].stewardId}` : "",
  );
  const [state, setState] = useState<StewardshipState | "">("");
  const [reason, setReason] = useState("");
  const [source, setSource] = useState("Software Hub — steward lifecycle control");
  const [confidence, setConfidence] = useState<ProvenanceConfidence>("declared");
  const [successorId, setSuccessorId] = useState("");
  const [scope, setScope] = useState("");
  const [copied, setCopied] = useState(false);
  const [audits, setAudits] = useState<TransitionAuditRecord[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const view = views.find((v) => `${v.subjectId}::${v.stewardId}` === pairKey) ?? views[0];
  const options = view ? allowedNextStates(view.currentState) : [];
  const chosen = state && options.includes(state) ? state : "";

  // Role authority. Composing a candidate is always readable; recording an
  // episode is not. Denials are shown with the required roles and the reason.
  const { roles, user } = useAuth();
  const authority = view && chosen ? permitsTransition(view.currentState, chosen, roles) : null;

  const result = useMemo(() => {
    if (!view || !chosen) return null;
    return draftEpisode(
      {
        subjectId: view.subjectId,
        stewardId: view.stewardId,
        state: chosen,
        at: new Date().toISOString(),
        source,
        confidence,
        reason,
        ...(successorId ? { successorId } : {}),
        ...(scope ? { scope } : {}),
      },
      ledger,
    );
  }, [view, chosen, source, confidence, reason, successorId, scope, ledger]);

  const declaration = result?.episode ? episodeDeclarationSource(result.episode) : "";

  // The UI never authorises. It *requests*, and the trusted boundary decides
  // independently — resolving the actor, re-reading the ledger, re-running
  // authority and lifecycle validation. The panel only renders the verdict.
  const requestTransition = async () => {
    if (!view || !chosen || submitting) return;
    setSubmitting(true);
    try {
      const boundary = createSessionTransitionBoundary({
        actorId: user?.id ?? null,
        roles,
        seed: ledger,
      });
      const { audit, episode } = await requestStewardshipTransition(
        {
          subjectId: view.subjectId,
          stewardId: view.stewardId,
          requestedState: chosen,
          reason,
          source,
          confidence,
          observedCurrentState: view.currentState,
          ...(successorId ? { successorId } : {}),
          ...(scope ? { scope } : {}),
        },
        boundary,
      );
      setAudits((a) => [audit, ...a]);
      if (episode) {
        setDrafts((d) => [...d, episode]);
        setState("");
        setReason("");
        setSuccessorId("");
        setScope("");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section>
      <SectionHeader eyebrow="STEWARDED_BY over time" title="Stewardship continuity" />
      <HtcCard variant="glass" className="p-4 space-y-4">
        <p className="text-[11.5px] leading-relaxed text-muted-foreground">
          A stewardship relation says who is responsible. These episodes say since when, under what
          standing, and what came before. Episodes are append-only: a state is superseded, never
          rewritten. A relation with no episode is <span className="text-amber-400">unknown</span>,
          never assumed active.
        </p>

        {/* Continuity timelines */}
        <div className="space-y-2">
          {views.map((v) => {
            const key = `${v.subjectId}::${v.stewardId}`;
            const selected = key === pairKey;
            return (
              <button
                key={key}
                onClick={() => {
                  setPairKey(key);
                  setState("");
                }}
                className={cn(
                  "w-full text-left rounded-lg border p-2.5 transition",
                  selected ? "border-primary/40 bg-primary/5" : "border-border/60 hover:border-border",
                )}
              >
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[12px] font-semibold">{nodeLabel(v.subjectId)}</span>
                  <span className="text-[11px] text-muted-foreground">stewarded by</span>
                  <span className="text-[12px] font-semibold">{nodeLabel(v.stewardId)}</span>
                  <Chip className={cn("ml-auto", STATE_TONE[v.currentState])}>{v.currentState}</Chip>
                </div>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  {v.carriesResponsibility
                    ? "Currently carries responsibility"
                    : "Does not currently carry responsibility"}
                  {v.since ? ` · since ${v.since.slice(0, 10)}` : ""}
                  {v.successorId ? ` · successor ${nodeLabel(v.successorId)}` : ""}
                </p>
                <ol className="mt-2 space-y-1">
                  {v.episodes.map((e) => (
                    <li key={e.id} className="text-[11px] leading-snug">
                      <span className="flex flex-wrap items-center gap-1.5">
                        <Chip className={STATE_TONE[e.state]}>{e.state}</Chip>
                        <span className="text-muted-foreground">{e.at.slice(0, 10)}</span>
                        <Chip>{e.confidence}</Chip>
                        {e.supersedes && (
                          <span className="text-[10px] font-mono text-muted-foreground">
                            supersedes {e.supersedes}
                          </span>
                        )}
                      </span>
                      <span className="block text-muted-foreground italic">{e.reason}</span>
                    </li>
                  ))}
                </ol>
              </button>
            );
          })}
        </div>

        {/* Episode controls */}
        {view && (
          <div className="rounded-lg border border-border/60 p-3 space-y-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              Record next episode
            </p>
            <p className="text-[11.5px]">
              Current standing:{" "}
              <Chip className={STATE_TONE[view.currentState]}>{view.currentState}</Chip>{" "}
              {view.currentState !== "unknown" && (
                <span className="text-muted-foreground">
                  {stateDefinition(view.currentState).meaning}
                </span>
              )}
            </p>

            {options.length === 0 ? (
              <p className="text-[11.5px] text-amber-400/90">
                This standing is terminal. No further episode may follow — a new stewardship must be
                declared as its own relation.
              </p>
            ) : (
              <>
                <div className="flex flex-wrap gap-1.5">
                  {options.map((o) => {
                    const may = permitsTransition(view.currentState, o, roles).allowed;
                    return (
                      <button
                        key={o}
                        onClick={() => setState(o)}
                        title={may ? undefined : `Requires a higher role · ${actionForTransition(view.currentState, o)}`}
                        className={cn(
                          "flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[10.5px] font-semibold transition",
                          chosen === o
                            ? STATE_TONE[o]
                            : "border-border/60 text-muted-foreground hover:text-foreground",
                          !may && "opacity-60",
                        )}
                      >
                        {!may && <Lock className="h-2.5 w-2.5" />}
                        {stateDefinition(o).label}
                      </button>
                    );
                  })}
                </div>

                {chosen && (
                  <div className="space-y-2">
                    <p className="text-[11px] text-muted-foreground">
                      {stateDefinition(chosen).meaning}
                    </p>
                    <label className="block">
                      <span className="text-[10.5px] font-semibold uppercase tracking-wide text-muted-foreground">
                        Reason (required — never inferred)
                      </span>
                      <textarea
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        rows={2}
                        className="mt-1 w-full rounded-lg border border-border/60 bg-background/40 p-2 text-[12px] outline-none focus:border-primary/50"
                        placeholder="Why does responsibility change now?"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[10.5px] font-semibold uppercase tracking-wide text-muted-foreground">
                        Provenance source
                      </span>
                      <input
                        value={source}
                        onChange={(e) => setSource(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-border/60 bg-background/40 p-2 text-[12px] outline-none focus:border-primary/50"
                      />
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {CONFIDENCES.map((c) => (
                        <button
                          key={c}
                          onClick={() => setConfidence(c)}
                          className={cn(
                            "rounded-lg border px-2.5 py-1 text-[10.5px] font-semibold transition",
                            confidence === c
                              ? "border-primary/40 bg-primary/10 text-primary"
                              : "border-border/60 text-muted-foreground hover:text-foreground",
                          )}
                        >
                          {c}
                        </button>
                      ))}
                    </div>
                    {chosen === "transferred" && (
                      <label className="block">
                        <span className="text-[10.5px] font-semibold uppercase tracking-wide text-muted-foreground">
                          Successor (required — responsibility cannot vanish)
                        </span>
                        <select
                          value={successorId}
                          onChange={(e) => setSuccessorId(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-border/60 bg-background/40 p-2 text-[12px] outline-none focus:border-primary/50"
                        >
                          <option value="">Select successor…</option>
                          {ONTOLOGY_ACTORS.filter((a) => a.id !== view.stewardId).map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.name}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                    {(chosen === "active" || chosen === "proposed") && (
                      <label className="block">
                        <span className="text-[10.5px] font-semibold uppercase tracking-wide text-muted-foreground">
                          Scope (optional)
                        </span>
                        <input
                          value={scope}
                          onChange={(e) => setScope(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-border/60 bg-background/40 p-2 text-[12px] outline-none focus:border-primary/50"
                          placeholder="Narrower than the whole identity, if applicable"
                        />
                      </label>
                    )}

                    {result && result.violations.length > 0 && (
                      <ul className="space-y-0.5">
                        {result.violations.map((v, i) => (
                          <li key={i} className="text-[11.5px] text-rose-400">
                            Refused · {v.problem}
                          </li>
                        ))}
                      </ul>
                    )}

                    {authority && !authority.allowed && (
                      <div className="rounded-lg border border-rose-500/30 bg-rose-500/5 p-2.5">
                        <p className="flex items-center gap-1.5 text-[11.5px] font-semibold text-rose-400">
                          <Lock className="h-3 w-3" /> Not authorised
                        </p>
                        <p className="mt-1 text-[11px] leading-snug text-muted-foreground">
                          {authority.reason}
                        </p>
                        <p className="mt-1 text-[10.5px] font-mono text-muted-foreground">
                          {authority.action} · requires {authority.requires.join(", ") || "an unrecorded role"}
                        </p>
                      </div>
                    )}

                    {declaration && authority?.allowed && (
                      <div className="space-y-2">
                        <pre className="overflow-x-auto rounded-lg border border-border/60 bg-background/60 p-2 text-[10.5px] leading-snug">
                          {declaration}
                        </pre>
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            onClick={() => void requestTransition()}
                            disabled={submitting}
                            className="flex items-center gap-1.5 rounded-lg border border-primary/40 bg-primary/10 px-3 py-1.5 text-[11px] font-semibold text-primary disabled:opacity-60"
                          >
                            <ShieldCheck className="h-3 w-3" />
                            {submitting ? "Requesting…" : "Request transition"}
                          </button>
                          <button
                            onClick={() => {
                              void navigator.clipboard?.writeText(declaration);
                              setCopied(true);
                              setTimeout(() => setCopied(false), 1800);
                            }}
                            className="flex items-center gap-1.5 rounded-lg border border-border/60 px-3 py-1.5 text-[11px] font-semibold text-muted-foreground hover:text-foreground"
                          >
                            {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                            {copied ? "Copied" : "Copy declaration"}
                          </button>
                        </div>
                        <p className="text-[10.5px] italic text-muted-foreground">
                          Three distinct steps:{" "}
                          <span className="text-foreground">client composition</span> (this form,
                          advisory only) →{" "}
                          <span className="text-foreground">trusted authorisation</span> (the
                          boundary re-resolves the actor and revalidates) →{" "}
                          <span className="text-amber-400">durable append</span>, which does not
                          exist yet. Append the declaration to STEWARDSHIP_EPISODES for durable
                          provenance — never edit a prior entry.
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* Governance attempts — a refusal is provenance too. */}
        {audits.length > 0 && (
          <div className="rounded-lg border border-border/60 p-3">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              Boundary decisions
              <Chip className="border-amber-500/30 bg-amber-500/10 text-amber-400">
                simulated append
              </Chip>
            </p>
            <ul className="mt-2 space-y-2">
              {audits.map((a) => (
                <li key={a.requestId} className="text-[11px] leading-snug">
                  <span className="flex flex-wrap items-center gap-1.5">
                    {a.outcome === "accepted" ? (
                      <Chip className="border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
                        accepted
                      </Chip>
                    ) : (
                      <Chip className="border-rose-500/30 bg-rose-500/10 text-rose-400">refused</Chip>
                    )}
                    <span className="font-mono text-[10px] text-muted-foreground">
                      {a.requestedTransition.from} → {a.requestedTransition.to} ·{" "}
                      {a.requestedTransition.action}
                    </span>
                    <span className="text-[10px] text-muted-foreground">{a.at.slice(11, 19)}</span>
                  </span>
                  {a.refusals.map((r) => (
                    <span key={r.code + r.message} className="flex items-start gap-1 text-rose-400/90">
                      <TriangleAlert className="mt-0.5 h-2.5 w-2.5 shrink-0" />
                      <span>
                        <span className="font-mono text-[10px]">{r.code}</span> — {r.message}
                      </span>
                    </span>
                  ))}
                  {a.episodeId && (
                    <span className="block font-mono text-[10px] text-muted-foreground">
                      episode {a.episodeId} · {classifyEventId(a.episodeId).scheme}
                    </span>
                  )}
                  <span className="block font-mono text-[10px] text-muted-foreground">
                    request {a.requestId}
                  </span>
                  <span className="block italic text-muted-foreground">{a.persistenceNote}</span>
                </li>
              ))}
            </ul>
            <ul className="mt-2 space-y-0.5">
              {TRANSITION_BOUNDARY_LIMITS.map((l) => (
                <li key={l} className="text-[10.5px] leading-snug text-muted-foreground">
                  · {l}
                </li>
              ))}
            </ul>
          </div>
        )}



        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Who may record what
          </p>
          <ul className="mt-1 space-y-1">
            {STEWARDSHIP_ACTION_MATRIX.map((p) => {
              const held = roles.some((r) => (p.roles as readonly string[]).includes(r));
              return (
                <li key={p.action} className="text-[11px] leading-snug">
                  <span className="flex flex-wrap items-center gap-1.5">
                    {held ? (
                      <Check className="h-3 w-3 text-emerald-400" />
                    ) : (
                      <Lock className="h-3 w-3 text-muted-foreground" />
                    )}
                    <span className="font-medium">{p.label}</span>
                    <Chip>{p.consequence}</Chip>
                    <span className="text-[10px] font-mono text-muted-foreground">
                      {p.roles.join(" · ")}
                    </span>
                  </span>
                  <span className="block italic text-muted-foreground">{p.rationale}</span>
                </li>
              );
            })}
          </ul>
          <ul className="mt-2 space-y-0.5">
            {AUTHORITY_LIMITS.map((l) => (
              <li key={l} className="text-[10.5px] text-muted-foreground leading-snug">· {l}</li>
            ))}
          </ul>
        </div>

        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Limits
          </p>
          <ul className="mt-1 space-y-0.5">
            {LIFECYCLE_LIMITS.map((l) => (
              <li key={l} className="text-[11px] leading-snug text-muted-foreground">
                · {l}
              </li>
            ))}
          </ul>
        </div>
      </HtcCard>
    </section>
  );
}
