// Candidate Evaluation Console — /more/steward-evaluation
// Shows a single person's current standing, readiness signals, and which
// criteria are passing or failing. Evidence only — induction stays human.

import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { PageHeader } from "@/components/PageHeader";
import {
  MetricCard,
  ModuleCard,
  StatusPill,
  EmptyState,
  LoadingState,
  SearchBar,
  ListRow,
} from "@/components/htc-ui";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Users,
  Gauge,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Activity,
  Award,
  ChevronRight,
  ClipboardCheck,
  FilePlus2,
  Clock,
  Link2,
  ArrowDownWideNarrow,
  ArrowUpNarrowWide,
  Share2,
  Printer,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  listEvaluableUsers,
  evaluateCandidate,
  requestAssessmentReview,
  submitCandidateEvidence,
  type CandidateEvaluation,
  type CriterionEvaluation,
  type EvaluableUser,
  type EvidenceTimelineEntry,
  type ThresholdEvaluation,
} from "@/modules/steward-induction";


export const Route = createFileRoute("/_app/more/steward-evaluation")({
  component: CandidateEvaluationConsole,
  validateSearch: (search: Record<string, unknown>): { user?: string } => ({
    user: typeof search.user === "string" && search.user ? search.user : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Candidate Evaluation — Atlas Hub" },
      {
        name: "description",
        content: "Current standing, readiness signals, and passing or failing criteria for a steward candidate.",
      },
      { property: "og:title", content: "Candidate Evaluation — Atlas Hub" },
      {
        property: "og:description",
        content: "Current standing, readiness signals, and passing or failing criteria for a steward candidate.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

const STATUS_TONE: Record<CriterionEvaluation["status"], "success" | "warning" | "muted"> = {
  passing: "success",
  stale: "warning",
  missing: "muted",
};

const STATUS_LABEL: Record<CriterionEvaluation["status"], string> = {
  passing: "Passing",
  stale: "Stale",
  missing: "Not met",
};

function CandidateEvaluationConsole() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const selected = search.user ?? null;
  const setSelected = (userId: string | null) =>
    navigate({ search: userId ? { user: userId } : {}, replace: !userId });
  const [q, setQ] = useState("");

  const fetchUsers = useServerFn(listEvaluableUsers);
  const fetchEvaluation = useServerFn(evaluateCandidate);

  const users = useQuery({
    queryKey: ["steward-induction", "evaluable-users"],
    queryFn: () => fetchUsers() as Promise<EvaluableUser[]>,
  });

  const evaluation = useQuery({
    queryKey: ["steward-induction", "evaluation", selected],
    queryFn: () => fetchEvaluation({ data: { user_id: selected! } }) as Promise<CandidateEvaluation>,
    enabled: !!selected,
  });

  const filtered = useMemo(() => {
    const list = users.data ?? [];
    const needle = q.trim().toLowerCase();
    if (!needle) return list;
    return list.filter((u) => (u.full_name ?? u.user_id).toLowerCase().includes(needle));
  }, [users.data, q]);

  return (
    <div className="pb-16">
      <PageHeader
        title="Candidate Evaluation"
        subtitle="Standing, readiness signals, and which criteria are passing or failing."
      />

      {!selected ? (
        <>
          <SearchBar value={q} onChange={setQ} placeholder="Search people…" className="mb-4" />
          {users.isLoading ? (
            <LoadingState label="Loading people…" />
          ) : filtered.length === 0 ? (
            <EmptyState
              icon={<Users className="h-5 w-5" />}
              title="No one to evaluate"
              description="People appear here once they have a profile in Atlas."
            />
          ) : (
            <div className="space-y-2">
              {filtered.map((u) => (
                <ListRow
                  key={u.user_id}
                  onClick={() => setSelected(u.user_id)}
                  leading={
                    <div className="h-9 w-9 rounded-full grid place-items-center border border-border bg-secondary">
                      {u.avatar_url ? (
                        <img src={u.avatar_url} alt="" className="h-full w-full rounded-full object-cover" />
                      ) : (
                        <span className="text-xs font-bold">{(u.full_name ?? "?")[0]?.toUpperCase()}</span>
                      )}
                    </div>
                  }
                  title={u.full_name ?? "Unnamed user"}
                  subtitle={u.standing ? `Standing: ${u.standing}` : "No standing recorded"}
                  trailing={<ChevronRight className="h-4 w-4 text-muted-foreground" />}
                />
              ))}
            </div>
          )}
        </>
      ) : (
        <>
          <button
            onClick={() => setSelected(null)}
            className="text-xs text-primary hover:underline mb-4 inline-flex items-center gap-1"
          >
            ← Back to people
          </button>
          {evaluation.isLoading || !evaluation.data ? (
            <LoadingState label="Evaluating candidate…" />
          ) : (
            <EvaluationDetail evaluation={evaluation.data} />
          )}
        </>
      )}
    </div>
  );
}

function EvaluationDetail({ evaluation }: { evaluation: CandidateEvaluation }) {
  const { readiness, criteria, ladder, standing } = evaluation;
  const passing = criteria.filter((c) => c.status === "passing").length;
  const nextRung = ladder.find((l) => !l.met);
  const highestMet = [...ladder].reverse().find((l) => l.met);

  const queryClient = useQueryClient();
  const [reviewOpen, setReviewOpen] = useState(false);
  const [reviewNote, setReviewNote] = useState("");
  const [evidenceOpen, setEvidenceOpen] = useState(false);
  const [evidenceKind, setEvidenceKind] = useState<string>("");
  const [evidenceNote, setEvidenceNote] = useState("");

  const requestReviewFn = useServerFn(requestAssessmentReview);
  const submitEvidenceFn = useServerFn(submitCandidateEvidence);

  const missingSignals = criteria.filter((c) => c.status !== "passing");
  const evidenceOptions = missingSignals.length > 0 ? missingSignals : criteria;

  const reviewMutation = useMutation({
    mutationFn: () => requestReviewFn({ data: { user_id: evaluation.user_id, note: reviewNote } }),
    onSuccess: () => {
      toast.success("Assessment review requested", {
        description: "A steward will review the evidence. Standing is unchanged until a human decides.",
      });
      setReviewOpen(false);
      setReviewNote("");
    },
    onError: (e: unknown) => toast.error(e instanceof Error ? e.message : "Could not request review"),
  });

  const handleShare = async () => {
    const url = `${window.location.origin}${window.location.pathname}?user=${encodeURIComponent(evaluation.user_id)}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: `Steward evaluation — ${evaluation.full_name ?? "candidate"}`, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      toast.success("Share link copied", { description: "Stakeholders with access will open this exact evaluation." });
    } catch {
      toast.error("Could not share link", { description: url });
    }
  };

  const evidenceMutation = useMutation({
    mutationFn: () =>
      submitEvidenceFn({
        data: { user_id: evaluation.user_id, event_name: evidenceKind, note: evidenceNote },
      }),
    onSuccess: () => {
      toast.success("Evidence recorded", { description: "Readiness has been recalculated." });
      setEvidenceOpen(false);
      setEvidenceKind("");
      setEvidenceNote("");
      queryClient.invalidateQueries({ queryKey: ["steward-induction"] });
    },
    onError: (e: unknown) => toast.error(e instanceof Error ? e.message : "Could not submit evidence"),
  });

  return (
    <div className="space-y-6">
      <ModuleCard
        title={evaluation.full_name ?? "Unnamed user"}
        subtitle={standing?.inducted_at ? `Inducted ${new Date(standing.inducted_at).toLocaleDateString()}` : "Never inducted"}
        meta={
          <StatusPill tone={standing?.standing === "renounced" ? "danger" : standing ? "success" : "muted"}>
            {standing?.standing ?? "no standing"}
          </StatusPill>
        }
      >
        <p className="text-xs text-muted-foreground mt-2 leading-relaxed">{readiness.reason}</p>
        <div className="flex flex-wrap gap-2 mt-4">
          <Button size="sm" onClick={() => setReviewOpen(true)} className="gap-1.5">
            <ClipboardCheck className="h-4 w-4" />
            Request assessment review
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              setEvidenceKind(evidenceOptions[0]?.event_name ?? "");
              setEvidenceOpen(true);
            }}
            disabled={criteria.length === 0}
            className="gap-1.5"
          >
            <FilePlus2 className="h-4 w-4" />
            Submit missing evidence
            {missingSignals.length > 0 && (
              <span className="ml-1 rounded-full bg-background/60 px-1.5 text-[10px] tabular-nums">
                {missingSignals.length}
              </span>
            )}
          </Button>
          <Button size="sm" variant="secondary" onClick={handleShare} className="gap-1.5 print:hidden">
            <Share2 className="h-4 w-4" />
            Copy share link
          </Button>
          <Button size="sm" variant="secondary" onClick={() => window.print()} className="gap-1.5 print:hidden">
            <Printer className="h-4 w-4" />
            Export PDF
          </Button>
        </div>

      </ModuleCard>

      <Dialog open={reviewOpen} onOpenChange={setReviewOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Request assessment review</DialogTitle>
            <DialogDescription>
              Flags {evaluation.full_name ?? "this candidate"} for human review. Readiness is evidence, not authority —
              induction still happens in the Indoctrination console.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="review-note">Note for the reviewing steward (optional)</Label>
            <Textarea
              id="review-note"
              value={reviewNote}
              onChange={(e) => setReviewNote(e.target.value)}
              placeholder="What should the reviewer weigh up?"
              rows={4}
            />
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setReviewOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => reviewMutation.mutate()} disabled={reviewMutation.isPending}>
              {reviewMutation.isPending ? "Requesting…" : "Request review"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={evidenceOpen} onOpenChange={setEvidenceOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Submit missing evidence</DialogTitle>
            <DialogDescription>
              Records a steward observation against a signal. This feeds readiness immediately and is fully audited.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Signal</Label>
              <Select value={evidenceKind} onValueChange={setEvidenceKind}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose a signal" />
                </SelectTrigger>
                <SelectContent>
                  {evidenceOptions.map((c) => (
                    <SelectItem key={c.event_name} value={c.event_name}>
                      {c.event_name} · {STATUS_LABEL[c.status]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="evidence-note">Evidence</Label>
              <Textarea
                id="evidence-note"
                value={evidenceNote}
                onChange={(e) => setEvidenceNote(e.target.value)}
                placeholder="What was observed, where, and by whom?"
                rows={4}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setEvidenceOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => evidenceMutation.mutate()}
              disabled={evidenceMutation.isPending || !evidenceKind || !evidenceNote.trim()}
            >
              {evidenceMutation.isPending ? "Recording…" : "Record evidence"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>


      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <MetricCard
          label="Readiness score"
          value={readiness.score.toFixed(1)}
          icon={<Gauge className="h-4 w-4" />}
          tone={readiness.recommendation === "ready" ? "success" : readiness.recommendation === "candidate" ? "info" : "default"}
          hint={readiness.recommendation === "ready" ? "Ready for induction" : readiness.recommendation === "candidate" ? "Suggested candidate" : "Hold"}
        />
        <MetricCard
          label="Criteria passing"
          value={`${passing}/${criteria.length}`}
          icon={<CheckCircle2 className="h-4 w-4" />}
          tone={passing === criteria.length && criteria.length > 0 ? "success" : "warning"}
        />
        <MetricCard
          label="Recommended"
          value={readiness.recommendedStanding ?? "—"}
          icon={<Award className="h-4 w-4" />}
          tone={readiness.recommendedStanding ? "success" : "default"}
          hint={highestMet ? `Highest rung met: ${highestMet.standing}` : "No rung met"}
        />
        <MetricCard
          label="Observations"
          value={evaluation.observation_count}
          icon={<Activity className="h-4 w-4" />}
          hint={
            evaluation.last_observation_at
              ? `Last ${new Date(evaluation.last_observation_at).toLocaleDateString()}`
              : "None recorded"
          }
        />
      </div>

      {/* Score breakdown */}
      <ScoreBreakdown criteria={criteria} score={readiness.score} nextRung={nextRung ?? null} />



      {/* Standing ladder */}
      <section>
        <h2 className="text-sm font-semibold mb-2">Standing ladder</h2>
        <div className="space-y-2">
          {ladder.length === 0 ? (
            <EmptyState
              icon={<AlertTriangle className="h-5 w-5" />}
              title="No thresholds configured"
              description="Configure thresholds in the Steward Indoctrination console."
            />
          ) : (
            ladder.map((rung) => {
              const pct = rung.min_score > 0 ? Math.min(100, (readiness.score / rung.min_score) * 100) : 100;
              return (
                <div key={rung.standing} className="surface rounded-2xl border border-border p-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {rung.met ? (
                        <CheckCircle2 className="h-4 w-4 text-success shrink-0" />
                      ) : (
                        <XCircle className="h-4 w-4 text-muted-foreground shrink-0" />
                      )}
                      <span className="text-sm font-medium capitalize truncate">{rung.standing}</span>
                    </div>
                    <span className="text-xs tabular-nums text-muted-foreground shrink-0">
                      {rung.met ? "met" : `needs +${rung.shortfall}`} · min {rung.min_score}
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 rounded-full bg-secondary overflow-hidden">
                    <div
                      className={cn("h-full rounded-full transition-all", rung.met ? "bg-success" : "bg-primary/60")}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  {rung.description && <p className="text-[11px] text-muted-foreground mt-1.5">{rung.description}</p>}
                </div>
              );
            })
          )}
        </div>
        {nextRung && (
          <p className="text-xs text-muted-foreground mt-2">
            Next rung <span className="capitalize font-medium text-foreground">{nextRung.standing}</span> requires{" "}
            {nextRung.shortfall} more points.
          </p>
        )}
      </section>

      {/* Criteria */}
      <section>
        <h2 className="text-sm font-semibold mb-2">Readiness signals</h2>
        {criteria.length === 0 ? (
          <EmptyState
            icon={<AlertTriangle className="h-5 w-5" />}
            title="No signals configured"
            description="Add observation kinds in the Steward Indoctrination console."
          />
        ) : (
          <div className="space-y-2">
            {criteria.map((c) => (
              <div key={c.event_name} className="surface rounded-2xl border border-border p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{c.event_name}</p>
                    {c.description && <p className="text-[11px] text-muted-foreground mt-0.5">{c.description}</p>}
                  </div>
                  <StatusPill tone={STATUS_TONE[c.status]}>{STATUS_LABEL[c.status]}</StatusPill>
                </div>
                <div className="grid grid-cols-4 gap-2 mt-3 text-[11px] text-muted-foreground">
                  <Stat label="Counted" value={String(c.observation_count)} />
                  <Stat label="Expired" value={String(c.expired_count)} />
                  <Stat label="Weight" value={String(c.weight)} />
                  <Stat label="Points" value={c.contribution.toFixed(1)} />
                </div>
                <p className="text-[11px] text-muted-foreground mt-2">
                  {c.window_days ? `Rolling ${c.window_days}-day window` : "No expiry window"}
                  {c.last_observed_at ? ` · last ${new Date(c.last_observed_at).toLocaleDateString()}` : " · never observed"}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Evidence timeline */}
      <EvidenceTimeline entries={evaluation.evidence_timeline} />


      <p className="text-xs text-muted-foreground leading-relaxed">
        Readiness is evidence, not authority. Induction remains a human decision made in the Steward Indoctrination
        console.
      </p>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="surface rounded-lg p-2 text-center border border-border/60">
      <p className="font-semibold text-foreground tabular-nums">{value}</p>
      <p>{label}</p>
    </div>
  );
}

type EvidenceSortKey = "occurred_at" | "recorded_at" | "score_value" | "event_name" | "source";

const EVIDENCE_SORTS: { key: EvidenceSortKey; label: string }[] = [
  { key: "occurred_at", label: "When it happened" },
  { key: "recorded_at", label: "When it was recorded" },
  { key: "score_value", label: "Points" },
  { key: "event_name", label: "Signal" },
  { key: "source", label: "Source" },
];

const SOURCE_LABEL: Record<string, string> = {
  manual_submission: "Manual submission",
  system_event: "System event",
  unattributed: "Unattributed",
};

function sourceLabel(source: string) {
  return SOURCE_LABEL[source] ?? source.replace(/_/g, " ");
}

function EvidenceTimeline({ entries }: { entries: EvidenceTimelineEntry[] }) {
  const [sortKey, setSortKey] = useState<EvidenceSortKey>("occurred_at");
  const [desc, setDesc] = useState(true);
  const [signal, setSignal] = useState<string>("all");

  const signals = useMemo(
    () => Array.from(new Set(entries.map((e) => e.event_name))).sort(),
    [entries],
  );

  const rows = useMemo(() => {
    const list = signal === "all" ? entries : entries.filter((e) => e.event_name === signal);
    const sorted = [...list].sort((a, b) => {
      let cmp: number;
      switch (sortKey) {
        case "score_value":
          cmp = a.score_value - b.score_value;
          break;
        case "event_name":
          cmp = a.event_name.localeCompare(b.event_name);
          break;
        case "source":
          cmp = a.source.localeCompare(b.source);
          break;
        case "recorded_at":
          cmp = new Date(a.recorded_at).getTime() - new Date(b.recorded_at).getTime();
          break;
        default:
          cmp = new Date(a.occurred_at).getTime() - new Date(b.occurred_at).getTime();
      }
      if (cmp === 0) cmp = new Date(a.occurred_at).getTime() - new Date(b.occurred_at).getTime();
      return desc ? -cmp : cmp;
    });
    return sorted;
  }, [entries, signal, sortKey, desc]);

  return (
    <section>
      <div className="flex items-center justify-between gap-2 mb-2 flex-wrap">
        <h2 className="text-sm font-semibold">Evidence timeline</h2>
        <div className="flex items-center gap-2">
          <Select value={signal} onValueChange={setSignal}>
            <SelectTrigger className="h-8 w-[150px] text-xs">
              <SelectValue placeholder="All signals" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All signals</SelectItem>
              {signals.map((s) => (
                <SelectItem key={s} value={s}>
                  {s}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={sortKey} onValueChange={(v) => setSortKey(v as EvidenceSortKey)}>
            <SelectTrigger className="h-8 w-[170px] text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {EVIDENCE_SORTS.map((s) => (
                <SelectItem key={s.key} value={s.key}>
                  Sort by {s.label.toLowerCase()}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            size="sm"
            variant="secondary"
            className="h-8 gap-1.5 text-xs"
            onClick={() => setDesc((d) => !d)}
            aria-label={desc ? "Sort ascending" : "Sort descending"}
          >
            {desc ? <ArrowDownWideNarrow className="h-4 w-4" /> : <ArrowUpNarrowWide className="h-4 w-4" />}
            {desc ? "Newest first" : "Oldest first"}
          </Button>
        </div>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          icon={<Activity className="h-5 w-5" />}
          title="No observations"
          description="Atlas records steward observations as qualifying events occur."
        />
      ) : (
        <ol className="relative space-y-2 pl-5">
          <span className="absolute left-1.5 top-2 bottom-2 w-px bg-border" aria-hidden />
          {rows.map((e) => (
            <li key={e.id} className="relative">
              <span
                className={cn(
                  "absolute -left-[14px] top-4 h-2 w-2 rounded-full ring-2 ring-background",
                  e.counted ? "bg-success" : "bg-muted-foreground/50",
                )}
                aria-hidden
              />
              <div className="surface rounded-2xl border border-border p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{e.event_name}</p>
                    {e.signal_description && (
                      <p className="text-[11px] text-muted-foreground mt-0.5">{e.signal_description}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <StatusPill tone={e.counted ? "success" : "muted"}>
                      {e.counted ? "Counted" : "Expired"}
                    </StatusPill>
                    <span className="text-xs tabular-nums text-muted-foreground">+{e.score_value}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-2 text-[11px] text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    {new Date(e.occurred_at).toLocaleString()}
                    {e.age_days > 0 && ` · ${e.age_days}d ago`}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <FilePlus2 className="h-3 w-3" />
                    {sourceLabel(e.source)}
                  </span>
                  {e.recorded_at && e.recorded_at !== e.occurred_at && (
                    <span>Recorded {new Date(e.recorded_at).toLocaleDateString()}</span>
                  )}
                  {e.event_id && (
                    <span className="inline-flex items-center gap-1 font-mono">
                      <Link2 className="h-3 w-3" />
                      {e.event_id.slice(0, 8)}
                    </span>
                  )}
                </div>

                {e.note && <p className="text-[11px] text-foreground/80 mt-2 leading-relaxed">{e.note}</p>}
              </div>
            </li>
          ))}
        </ol>
      )}

      <p className="text-[11px] text-muted-foreground mt-2">
        Showing {rows.length} of {entries.length} observations. Expired evidence is preserved — history is never
        discarded, it simply stops scoring.
      </p>
    </section>
  );
}

function ScoreBreakdown({
  criteria,
  score,
  nextRung,
}: {
  criteria: CriterionEvaluation[];
  score: number;
  nextRung: ThresholdEvaluation | null;
}) {
  const contributing = useMemo(
    () => criteria.filter((c) => c.contribution > 0).sort((a, b) => b.contribution - a.contribution),
    [criteria],
  );

  const blockers = useMemo(
    () =>
      criteria
        .filter((c) => c.status !== "passing")
        // Weight is the points a single fresh observation would restore.
        .sort((a, b) => b.weight - a.weight || a.event_name.localeCompare(b.event_name)),
    [criteria],
  );

  const max = contributing[0]?.contribution ?? 0;
  const recoverable = blockers.reduce((sum, c) => sum + c.weight, 0);

  if (criteria.length === 0) return null;

  return (
    <section className="surface rounded-2xl border border-border p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold">How this score is made</h2>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            {contributing.length} of {criteria.length} signals are contributing {score.toFixed(1)} points.
          </p>
        </div>
        {nextRung && (
          <StatusPill tone={nextRung.shortfall <= recoverable ? "warning" : "danger"}>
            +{nextRung.shortfall} to {nextRung.standing}
          </StatusPill>
        )}
      </div>

      {contributing.length === 0 ? (
        <p className="text-xs text-muted-foreground mt-3">
          No signal is contributing yet. Every criterion below is a blocker.
        </p>
      ) : (
        <div className="space-y-2 mt-3">
          {contributing.map((c) => {
            const share = score > 0 ? (c.contribution / score) * 100 : 0;
            const pct = max > 0 ? (c.contribution / max) * 100 : 0;
            return (
              <div key={c.event_name}>
                <div className="flex items-baseline justify-between gap-2 text-[11px]">
                  <span className="truncate text-foreground">{c.event_name}</span>
                  <span className="tabular-nums text-muted-foreground shrink-0">
                    {c.observation_count} × {c.weight} = {c.contribution.toFixed(1)} pts · {share.toFixed(0)}%
                  </span>
                </div>
                <div className="mt-1 h-1.5 rounded-full bg-secondary overflow-hidden">
                  <div className="h-full rounded-full bg-primary/70" style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="mt-4 border-t border-border pt-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold inline-flex items-center gap-1.5">
            <AlertTriangle className="h-3.5 w-3.5 text-warning" />
            Top blockers
          </h3>
          <span className="text-[11px] text-muted-foreground tabular-nums">
            {recoverable.toFixed(1)} pts recoverable
          </span>
        </div>

        {blockers.length === 0 ? (
          <p className="text-[11px] text-muted-foreground mt-2 inline-flex items-center gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5 text-success" />
            Every signal is passing — nothing is holding this candidate back.
          </p>
        ) : (
          <ul className="space-y-2 mt-2">
            {blockers.slice(0, 5).map((c, i) => (
              <li key={c.event_name} className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-medium truncate">
                    <span className="text-muted-foreground tabular-nums mr-1.5">{i + 1}.</span>
                    {c.event_name}
                  </p>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    {c.status === "stale"
                      ? `${c.expired_count} observation${c.expired_count === 1 ? "" : "s"} aged out of the ${c.window_days}-day window`
                      : "Never observed"}
                    {c.last_observed_at
                      ? ` · last ${new Date(c.last_observed_at).toLocaleDateString()}`
                      : ""}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <StatusPill tone={STATUS_TONE[c.status]}>{STATUS_LABEL[c.status]}</StatusPill>
                  <p className="text-[11px] text-muted-foreground tabular-nums mt-1">+{c.weight} pts</p>
                </div>
              </li>
            ))}
          </ul>
        )}

        {nextRung && blockers.length > 0 && (
          <p className="text-[11px] text-muted-foreground mt-3 leading-relaxed">
            {nextRung.shortfall <= recoverable
              ? `Clearing these blockers would cover the ${nextRung.shortfall} points still needed for ${nextRung.standing}.`
              : `Even clearing every blocker leaves ${(nextRung.shortfall - recoverable).toFixed(1)} points short of ${nextRung.standing}; more observations of passing signals are needed too.`}
          </p>
        )}
      </div>
    </section>
  );
}
