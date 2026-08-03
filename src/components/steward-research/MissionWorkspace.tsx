// Steward Research Console — mission workspace.
// Renders the full research loop for one mission: boundary, sources, claims,
// identities, relationships, unknowns, models, promotion.
import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import {
  Globe, Quote, Users, GitBranch, HelpCircle, Activity, ArrowUpRight,
  Pause, Play, ShieldAlert, ShieldCheck,
} from "lucide-react";
import { HtcCard, SectionHeader } from "@/components/htc";
import { MissionViews } from "./MissionViews";
import { AnswerConsole } from "./AnswerConsole";

import {
  getMissionWorkspace, proposeBoundary, reviewBoundary, setRunStage, setRunPaused,
  registerSource, verifySourceFingerprint, recordClaim, recordUnknown, reconcileIdentity, proposeRelationship,
  listIdentities, runModel, submitPromotion, reviewPromotion,
  DIMENSION_KEYS, DIMENSION_LABELS, confidenceBand, CANDIDATE_TYPES,
  RUN_STAGES, EPISTEMIC_CLASSES,
  type EpistemicClass, type RunStage,
} from "@/modules/steward-research";

const input =
  "w-full rounded-xl bg-background/60 border border-border px-3 py-2 text-sm outline-none focus:border-primary/60";
const btn =
  "rounded-xl px-3 py-2 text-xs font-medium border border-border bg-background/60 hover:bg-accent transition-colors disabled:opacity-40";
const btnPrimary =
  "rounded-xl px-3 py-2 text-xs font-semibold bg-primary/15 text-primary border border-primary/30 hover:bg-primary/25 transition-colors disabled:opacity-40";

function Chip({ tone, children }: { tone: "good" | "warn" | "bad" | "neutral"; children: React.ReactNode }) {
  const cls =
    tone === "good" ? "text-emerald-400 border-emerald-500/30 bg-emerald-500/10"
    : tone === "warn" ? "text-amber-400 border-amber-500/30 bg-amber-500/10"
    : tone === "bad" ? "text-rose-400 border-rose-500/30 bg-rose-500/10"
    : "text-muted-foreground border-border bg-muted/30";
  return <span className={`rounded-full border px-2 py-0.5 text-[10px] ${cls}`}>{children}</span>;
}

function Band({ value }: { value: number }) {
  const band = confidenceBand(value);
  const tone =
    band === "high" ? "text-emerald-400 border-emerald-500/30 bg-emerald-500/10"
    : band === "moderate" ? "text-amber-400 border-amber-500/30 bg-amber-500/10"
    : "text-muted-foreground border-border bg-muted/30";
  return (
    <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] ${tone}`}>
      {Math.round(value * 100)}% · {band}
    </span>
  );
}

export function MissionWorkspace({ missionId }: { missionId: string }) {
  const qc = useQueryClient();
  const fetchWorkspace = useServerFn(getMissionWorkspace);
  const fetchIdentities = useServerFn(listIdentities);

  const ws = useQuery({
    queryKey: ["research-workspace", missionId],
    queryFn: () => fetchWorkspace({ data: { missionId } }),
  });
  const identities = useQuery({
    queryKey: ["research-identities", missionId],
    queryFn: () => fetchIdentities({ data: { missionId } }),
  });

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["research-workspace", missionId] });
    void qc.invalidateQueries({ queryKey: ["research-identities", missionId] });
  };
  const onError = (e: unknown) => toast.error(e instanceof Error ? e.message : "Something went wrong");

  const useAct = <TIn, TOut>(fn: (a: { data: TIn }) => Promise<TOut>, msg: string) =>
    useMutation({
      mutationFn: (data: TIn) => fn({ data }),
      onSuccess: () => { toast.success(msg); refresh(); },
      onError,
    });

  const boundaryM = useAct(useServerFn(proposeBoundary), "Boundary proposed");
  const boundaryReviewM = useAct(useServerFn(reviewBoundary), "Boundary reviewed");
  const stageM = useAct(useServerFn(setRunStage), "Stage advanced");
  const pauseM = useAct(useServerFn(setRunPaused), "Run state changed");
  const sourceM = useAct(useServerFn(registerSource), "Source registered");
  const verifyM = useAct(useServerFn(verifySourceFingerprint), "Fingerprint checked");
  const claimM = useAct(useServerFn(recordClaim), "Claim recorded");
  const unknownM = useAct(useServerFn(recordUnknown), "Unknown recorded");
  const identityM = useAct(useServerFn(reconcileIdentity), "Identity reconciled");
  const relationM = useAct(useServerFn(proposeRelationship), "Relationship proposed");
  const modelM = useAct(useServerFn(runModel), "Trajectory modelled");
  const promoM = useAct(useServerFn(submitPromotion), "Candidate submitted");
  const promoReviewM = useAct(useServerFn(reviewPromotion), "Candidate reviewed");

  // Local form state
  const [inside, setInside] = useState("");
  const [outside, setOutside] = useState("");
  const [rationale, setRationale] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [publisher, setPublisher] = useState("");
  const [statement, setStatement] = useState("");
  const [epClass, setEpClass] = useState<EpistemicClass>("reported");
  const [dims, setDims] = useState<Record<string, number>>({
    source_quality: 0.6, corroboration: 0.4, recency: 0.6, directness: 0.5,
  });
  const [claimSource, setClaimSource] = useState("");
  const [alias, setAlias] = useState("");
  const [aliasLabel, setAliasLabel] = useState("");
  const [relFrom, setRelFrom] = useState("");
  const [relTo, setRelTo] = useState("");
  const [relation, setRelation] = useState("DEPENDS_ON");
  const [relSource, setRelSource] = useState("");
  const [scenario, setScenario] = useState("");
  const [assumptions, setAssumptions] = useState("");
  const [steps, setSteps] = useState("");
  const [candType, setCandType] = useState<string>("registry");
  const [candTitle, setCandTitle] = useState("");
  const [unknownQ, setUnknownQ] = useState("");

  const data = ws.data;
  const run = data?.run;
  const stage = (run?.stage ?? "mission") as RunStage;
  const paused = Boolean(run?.paused);
  const sources = data?.sources ?? [];
  const identityList = identities.data?.identities ?? [];

  const evidenceByTarget = useMemo(() => {
    const m = new Map<string, number>();
    for (const e of data?.evidence ?? []) m.set(e.target_id, (m.get(e.target_id) ?? 0) + 1);
    return m;
  }, [data?.evidence]);

  if (ws.isLoading) return <p className="px-4 py-10 text-sm text-muted-foreground">Loading mission…</p>;
  if (!data?.mission) return <p className="px-4 py-10 text-sm text-muted-foreground">Mission not found.</p>;

  const boundary = data.boundary;
  const boundaryAccepted = boundary?.review_status === "accepted";

  return (
    <div className="space-y-6">
      {/* Run rail */}
      <HtcCard variant="glass" className="p-4">
        <div className="flex items-center justify-between gap-3 mb-3">
          <div className="min-w-0">
            <p className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Run stage</p>
            <p className="text-sm font-semibold capitalize">{stage}</p>
          </div>
          <button
            className={btn}
            disabled={!run || pauseM.isPending}
            onClick={() => run && pauseM.mutate({ runId: run.id, paused: !paused })}
          >
            {paused ? <Play className="h-3.5 w-3.5 inline mr-1" /> : <Pause className="h-3.5 w-3.5 inline mr-1" />}
            {paused ? "Resume" : "Pause"}
          </button>
        </div>
        {paused && (
          <p className="mb-3 flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-400">
            <ShieldAlert className="h-3.5 w-3.5" /> Run is paused. Writes and promotion review are blocked.
          </p>
        )}
        <div className="flex flex-wrap gap-1.5">
          {RUN_STAGES.map((s) => (
            <button
              key={s}
              disabled={!run || paused || stageM.isPending}
              onClick={() => run && stageM.mutate({ runId: run.id, stage: s })}
              className={`rounded-full border px-2.5 py-1 text-[10px] capitalize transition-colors ${
                s === stage
                  ? "border-primary/40 bg-primary/15 text-primary"
                  : "border-border text-muted-foreground hover:bg-accent"
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </HtcCard>

      {/* Visual inspection: map, graph, timeline, evidence */}
      <MissionViews
        missionId={missionId}
        paused={paused}
        identities={identityList}
        sources={sources}
        claims={data.claims}
        unknowns={data.unknowns}
        models={data.models}
        candidates={data.candidates}
        evidence={data.evidence}
      />

      {/* Question and answer over the accumulated record */}
      <AnswerConsole missionId={missionId} />



      {/* Boundary */}
      <section>
        <SectionHeader eyebrow="Stage 2" title="System boundary" />
        <HtcCard className="p-4 space-y-3">
          {boundary ? (
            <div className="space-y-2 text-xs">
              <p className="text-muted-foreground">Inside: <span className="text-foreground">{(boundary.inside as string[] | null ?? []).join(", ") || "—"}</span></p>
              <p className="text-muted-foreground">Outside: <span className="text-foreground">{(boundary.outside as string[] | null ?? []).join(", ") || "—"}</span></p>
              <p className="text-muted-foreground">{boundary.rationale}</p>
              <p className="text-[11px]">
                Review: <span className="capitalize font-medium">{boundary.review_status}</span>
              </p>
              {boundary.review_status === "pending" && (
                <div className="flex gap-2 pt-1">
                  <button className={btnPrimary} onClick={() => boundaryReviewM.mutate({ boundaryId: boundary.id, decision: "accepted" })}>Accept boundary</button>
                  <button className={btn} onClick={() => boundaryReviewM.mutate({ boundaryId: boundary.id, decision: "returned" })}>Return</button>
                </div>
              )}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">No boundary proposed yet.</p>
          )}
          {(!boundary || boundary.review_status === "returned") && (
            <div className="space-y-2 pt-2 border-t border-border">
              <input className={input} placeholder="Inside the boundary (comma separated)" value={inside} onChange={(e) => setInside(e.target.value)} />
              <input className={input} placeholder="Outside the boundary (comma separated)" value={outside} onChange={(e) => setOutside(e.target.value)} />
              <textarea className={input} rows={2} placeholder="Rationale" value={rationale} onChange={(e) => setRationale(e.target.value)} />
              <button
                className={btnPrimary}
                disabled={paused || boundaryM.isPending}
                onClick={() => boundaryM.mutate({
                  missionId,
                  inside: inside.split(",").map((s) => s.trim()).filter(Boolean),
                  outside: outside.split(",").map((s) => s.trim()).filter(Boolean),
                  rationale,
                })}
              >
                Propose boundary
              </button>
            </div>
          )}
        </HtcCard>
      </section>

      {/* Sources */}
      <section>
        <SectionHeader eyebrow="Stage 3" title="Sources" right={<span className="text-xs text-muted-foreground">{sources.length}</span>} />
        <HtcCard className="p-4 space-y-3">
          {!boundaryAccepted && <p className="text-[11px] text-amber-400">Boundary must be accepted before sources are registered.</p>}
          <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
            <input className={input} placeholder="https://source.example/report" value={sourceUrl} onChange={(e) => setSourceUrl(e.target.value)} />
            <input className={input} placeholder="Publisher (optional)" value={publisher} onChange={(e) => setPublisher(e.target.value)} />
          </div>
          <button
            className={btnPrimary}
            disabled={paused || !boundaryAccepted || sourceM.isPending}
            onClick={() => sourceM.mutate({ missionId, url: sourceUrl, publisher: publisher || undefined })}
          >
            <Globe className="h-3.5 w-3.5 inline mr-1" /> Register source
          </button>
          <ul className="space-y-2">
            {sources.map((s) => (
              <li key={s.id} className="rounded-xl border border-border/60 bg-background/40 p-2.5 space-y-1.5">
                <div className="flex items-center gap-2 text-xs">
                  <span className="truncate flex-1">{s.publisher || s.title || s.url}</span>
                  <span className="text-[10px] text-muted-foreground">{s.provenance_mode}</span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Chip tone={s.eligibility === "eligible" ? "good" : s.eligibility === "restricted" ? "warn" : "bad"}>
                    {s.eligibility}
                  </Chip>
                  <Chip tone={s.format_eligible ? "neutral" : "bad"}>{s.format_kind ?? "unknown format"}</Chip>
                  <Chip tone={s.license_eligible ? "good" : "warn"}>
                    {s.license_id ? `licence: ${s.license_id}` : "licence: undeclared"}
                  </Chip>
                  <Chip
                    tone={
                      s.fingerprint_status === "verified" ? "good"
                      : s.fingerprint_status === "unverified" ? "neutral" : "bad"
                    }
                  >
                    <ShieldCheck className="h-3 w-3 inline mr-0.5" />
                    {s.fingerprint_status}
                  </Chip>
                  <button
                    className="rounded-full border border-border px-2 py-0.5 text-[10px] hover:bg-accent disabled:opacity-40"
                    disabled={verifyM.isPending}
                    onClick={() => verifyM.mutate({ sourceId: s.id })}
                  >
                    Verify fingerprint
                  </button>
                </div>
                {s.eligibility_reason && (
                  <p className="text-[10px] text-muted-foreground leading-snug">{s.eligibility_reason}</p>
                )}
                {s.content_hash && (
                  <p className="font-mono text-[10px] text-muted-foreground/70 truncate">
                    {s.fingerprint_algo}:{s.content_hash}
                    {s.fingerprint_verified_at ? ` · checked ${new Date(s.fingerprint_verified_at).toLocaleString()}` : ""}
                  </p>
                )}
              </li>
            ))}
          </ul>

        </HtcCard>
      </section>

      {/* Claims */}
      <section>
        <SectionHeader eyebrow="Stage 4" title="Claims" right={<span className="text-xs text-muted-foreground">{data.claims.length}</span>} />
        <HtcCard className="p-4 space-y-3">
          <textarea className={input} rows={2} placeholder="Claim statement" value={statement} onChange={(e) => setStatement(e.target.value)} />
          <div className="grid gap-2 sm:grid-cols-2">
            <select className={input} value={epClass} onChange={(e) => setEpClass(e.target.value as EpistemicClass)}>
              {EPISTEMIC_CLASSES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <select className={input} value={claimSource} onChange={(e) => setClaimSource(e.target.value)}>
              <option value="">No source link</option>
              {sources.map((s) => <option key={s.id} value={s.id}>{s.publisher || s.url}</option>)}
            </select>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {DIMENSION_KEYS.map((k) => (
              <label key={String(k)} className="text-[11px] text-muted-foreground">
                {DIMENSION_LABELS[k]} · {Math.round((dims[String(k)] ?? 0) * 100)}%
                <input
                  type="range" min={0} max={1} step={0.05}
                  value={dims[String(k)] ?? 0}
                  onChange={(e) => setDims((d) => ({ ...d, [String(k)]: Number(e.target.value) }))}
                  className="w-full accent-primary"
                />
              </label>
            ))}
          </div>
          <button
            className={btnPrimary}
            disabled={paused || claimM.isPending}
            onClick={() => claimM.mutate({
              missionId, statement, epistemicClass: epClass,
              dimensions: dims as never, sourceId: claimSource || undefined,
            })}
          >
            <Quote className="h-3.5 w-3.5 inline mr-1" /> Record claim
          </button>
          <ul className="space-y-2 pt-1">
            {data.claims.map((c) => (
              <li key={c.id} className="flex items-start gap-2 text-xs">
                <span className="flex-1">
                  {c.statement}
                  <span className="ml-1 text-[10px] text-muted-foreground">
                    · {c.epistemic_class} · v{c.version} · {evidenceByTarget.get(c.id) ?? 0} evidence
                    {c.superseded_by ? " · superseded" : ""}
                  </span>
                </span>
                <Band value={Number(c.confidence ?? 0)} />
              </li>
            ))}
          </ul>
        </HtcCard>
      </section>

      {/* Identities + relationships */}
      <section>
        <SectionHeader eyebrow="Stages 5–6" title="Identities and relationships" />
        <HtcCard className="p-4 space-y-3">
          <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
            <input className={input} placeholder="Alias (e.g. SEQ Water)" value={alias} onChange={(e) => setAlias(e.target.value)} />
            <input className={input} placeholder="Canonical label (optional)" value={aliasLabel} onChange={(e) => setAliasLabel(e.target.value)} />
            <button
              className={btnPrimary}
              disabled={paused || identityM.isPending}
              onClick={() => identityM.mutate({ missionId, alias, label: aliasLabel || undefined })}
            >
              <Users className="h-3.5 w-3.5 inline mr-1" /> Reconcile
            </button>
          </div>
          <ul className="flex flex-wrap gap-1.5">
            {identityList.map((i) => (
              <li key={i.id} className="rounded-full border border-border px-2.5 py-1 text-[10px]">
                {i.label} <span className="text-muted-foreground">({i.aliases.length} alias)</span>
              </li>
            ))}
          </ul>
          <div className="grid gap-2 sm:grid-cols-2 pt-2 border-t border-border">
            <select className={input} value={relFrom} onChange={(e) => setRelFrom(e.target.value)}>
              <option value="">From identity…</option>
              {identityList.map((i) => <option key={i.id} value={i.id}>{i.label}</option>)}
            </select>
            <select className={input} value={relTo} onChange={(e) => setRelTo(e.target.value)}>
              <option value="">To identity…</option>
              {identityList.map((i) => <option key={i.id} value={i.id}>{i.label}</option>)}
            </select>
            <input className={input} placeholder="Relation (DEPENDS_ON)" value={relation} onChange={(e) => setRelation(e.target.value)} />
            <select className={input} value={relSource} onChange={(e) => setRelSource(e.target.value)}>
              <option value="">Evidence source (required)…</option>
              {sources.map((s) => <option key={s.id} value={s.id}>{s.publisher || s.url}</option>)}
            </select>
          </div>
          <button
            className={btnPrimary}
            disabled={paused || !relSource || relationM.isPending}
            onClick={() => relationM.mutate({ missionId, fromId: relFrom, toId: relTo, relation, sourceId: relSource })}
          >
            <GitBranch className="h-3.5 w-3.5 inline mr-1" /> Propose relationship
          </button>
        </HtcCard>
      </section>

      {/* Unknowns */}
      <section>
        <SectionHeader eyebrow="Stage 7" title="Unknowns" right={<span className="text-xs text-muted-foreground">{data.unknowns.length}</span>} />
        <HtcCard className="p-4 space-y-3">
          <input className={input} placeholder="What can this research not yet answer?" value={unknownQ} onChange={(e) => setUnknownQ(e.target.value)} />
          <button
            className={btnPrimary}
            disabled={paused || unknownM.isPending}
            onClick={() => unknownM.mutate({ missionId, question: unknownQ })}
          >
            <HelpCircle className="h-3.5 w-3.5 inline mr-1" /> Record unknown
          </button>
          <ul className="space-y-1 text-xs">
            {data.unknowns.map((u) => <li key={u.id}>· {u.question}</li>)}
          </ul>
        </HtcCard>
      </section>

      {/* Models */}
      <section>
        <SectionHeader eyebrow="Stage 8" title="Conditional trajectories" />
        <HtcCard className="p-4 space-y-3">
          <input className={input} placeholder="Scenario (e.g. Substation X offline 48h)" value={scenario} onChange={(e) => setScenario(e.target.value)} />
          <textarea className={input} rows={2} placeholder="Assumptions, one per line" value={assumptions} onChange={(e) => setAssumptions(e.target.value)} />
          <textarea className={input} rows={3} placeholder="Trajectory steps, one per line" value={steps} onChange={(e) => setSteps(e.target.value)} />
          <p className="text-[11px] text-muted-foreground">A counter-model is generated automatically; nothing is presented as prediction.</p>
          <button
            className={btnPrimary}
            disabled={paused || modelM.isPending}
            onClick={() => modelM.mutate({
              missionId, scenario,
              assumptions: assumptions.split("\n").map((s) => s.trim()).filter(Boolean),
              trajectory: steps.split("\n").map((s) => s.trim()).filter(Boolean).map((step) => ({ step })),
            })}
          >
            <Activity className="h-3.5 w-3.5 inline mr-1" /> Run trajectory
          </button>
          <ul className="space-y-1 text-xs">
            {data.models.map((m) => <li key={m.id}>· {m.scenario} <span className="text-[10px] text-muted-foreground">conditional + counter-model</span></li>)}
          </ul>
        </HtcCard>
      </section>

      {/* Promotion */}
      <section>
        <SectionHeader eyebrow="Stage 9" title="Promotion candidates" />
        <HtcCard className="p-4 space-y-3">
          <div className="grid gap-2 sm:grid-cols-[auto_1fr]">
            <select className={input} value={candType} onChange={(e) => setCandType(e.target.value)}>
              {CANDIDATE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
            <input className={input} placeholder="Candidate title" value={candTitle} onChange={(e) => setCandTitle(e.target.value)} />
          </div>
          <button
            className={btnPrimary}
            disabled={paused || promoM.isPending}
            onClick={() => promoM.mutate({ missionId, candidateType: candType, title: candTitle })}
          >
            <ArrowUpRight className="h-3.5 w-3.5 inline mr-1" /> Submit candidate
          </button>
          <ul className="space-y-2 text-xs">
            {data.candidates.map((c) => (
              <li key={c.id} className="flex items-center gap-2">
                <span className="flex-1 truncate">{c.title} <span className="text-[10px] text-muted-foreground">· {c.candidate_type} · {c.review_status}</span></span>
                {c.review_status === "pending" && (
                  <>
                    <button className={btnPrimary} onClick={() => promoReviewM.mutate({ candidateId: c.id, decision: "accepted" })}>Accept</button>
                    <button className={btn} onClick={() => promoReviewM.mutate({ candidateId: c.id, decision: "rejected" })}>Reject</button>
                  </>
                )}
              </li>
            ))}
          </ul>
          <p className="text-[11px] text-muted-foreground">
            Acceptance records intent only. No registry, doctrine or Atlas structure is mutated automatically.
          </p>
        </HtcCard>
      </section>
    </div>
  );
}
