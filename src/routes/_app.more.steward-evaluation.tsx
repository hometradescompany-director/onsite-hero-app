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
} from "@/modules/steward-induction";


export const Route = createFileRoute("/_app/more/steward-evaluation")({
  component: CandidateEvaluationConsole,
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
  const [selected, setSelected] = useState<string | null>(null);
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

      {/* Evidence */}
      <section>
        <h2 className="text-sm font-semibold mb-2">Recent evidence</h2>
        {evaluation.recent_observations.length === 0 ? (
          <EmptyState
            icon={<Activity className="h-5 w-5" />}
            title="No observations"
            description="Atlas records steward observations as qualifying events occur."
          />
        ) : (
          <div className="space-y-2">
            {evaluation.recent_observations.map((o, i) => (
              <ListRow
                key={`${o.event_name}-${o.occurred_at}-${i}`}
                title={o.event_name}
                subtitle={new Date(o.occurred_at).toLocaleString()}
                trailing={<span className="text-xs tabular-nums text-muted-foreground">+{o.score_value}</span>}
              />
            ))}
          </div>
        )}
      </section>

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
