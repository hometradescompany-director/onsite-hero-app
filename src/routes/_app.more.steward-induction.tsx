// Steward Indoctrination Console — /more/steward-induction
// Human projection of the steward_induction registry.
// Threshold ritual, readiness scoring, oath acknowledgement, and induction.

import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { PageHeader } from "@/components/PageHeader";
import {
  MetricCard,
  ModuleCard,
  StatusPill,
  FilterBar,
  EmptyState,
  LoadingState,
  SideDrawer,
  ListRow,
} from "@/components/htc-ui";
import { toast } from "sonner";
import {
  Shield,
  Crown,
  BookOpen,
  SlidersHorizontal,
  Users,
  Award,
  RotateCcw,
  CheckCircle2,
  XCircle,
  ScrollText,
  Gauge,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  suggestCandidates,
  listStewardStandings,
  getActiveOathVersion,
  listObservationKinds,
  listThresholds,
  recordOathAcknowledgement,
  grantStewardStanding,
  revokeStewardStanding,
  upsertOathVersion,
  upsertObservationKind,
  upsertThreshold,
  type CandidateView,
  type StewardStandingValue,
  type StewardOathVersionRow,
  type StewardObservationKindRow,
  type StewardThresholdRow,
} from "@/modules/steward-induction";

export const Route = createFileRoute("/_app/more/steward-induction")({
  component: StewardInductionConsole,
  head: () => ({
    meta: [
      { title: "Steward Indoctrination — Atlas Hub" },
      { name: "description", content: "Threshold ritual and standing for Atlas stewards." },
      { property: "og:title", content: "Steward Indoctrination — Atlas Hub" },
      { property: "og:description", content: "Threshold ritual and standing for Atlas stewards." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

const TABS = [
  { value: "candidates", label: "Candidates", icon: Users },
  { value: "roster", label: "Roster", icon: Award },
  { value: "oath", label: "Oath", icon: BookOpen },
  { value: "thresholds", label: "Thresholds", icon: SlidersHorizontal },
] as const;

type Tab = (typeof TABS)[number]["value"];

const STANDING_TONE: Record<StewardStandingValue, "default" | "success" | "warning" | "danger" | "info" | "muted"> = {
  candidate: "info",
  aspirant: "warning",
  steward: "success",
  elder: "success",
  renounced: "danger",
};

const STANDING_ICON: Record<StewardStandingValue, React.ReactNode> = {
  candidate: <Shield className="h-4 w-4" />,
  aspirant: <BookOpen className="h-4 w-4" />,
  steward: <Award className="h-4 w-4" />,
  elder: <Crown className="h-4 w-4" />,
  renounced: <XCircle className="h-4 w-4" />,
};

function StewardInductionConsole() {
  const [tab, setTab] = useState<Tab>("candidates");
  const qc = useQueryClient();

  const fetchCandidates = useServerFn(suggestCandidates);
  const fetchRoster = useServerFn(listStewardStandings);
  const fetchOath = useServerFn(getActiveOathVersion);
  const fetchKinds = useServerFn(listObservationKinds);
  const fetchThresholds = useServerFn(listThresholds);

  const candidates = useQuery({
    queryKey: ["steward-induction", "candidates"],
    queryFn: () => fetchCandidates(),
  });
  const roster = useQuery({
    queryKey: ["steward-induction", "roster"],
    queryFn: () => fetchRoster(),
  });
  const oath = useQuery({
    queryKey: ["steward-induction", "oath"],
    queryFn: () => fetchOath(),
  });
  const kinds = useQuery({
    queryKey: ["steward-induction", "kinds"],
    queryFn: () => fetchKinds(),
  });
  const thresholds = useQuery({
    queryKey: ["steward-induction", "thresholds"],
    queryFn: () => fetchThresholds(),
  });

  const isLoading =
    candidates.isLoading || roster.isLoading || oath.isLoading || kinds.isLoading || thresholds.isLoading;

  const metrics = useMemo(() => {
    const c = candidates.data ?? [];
    const r = roster.data ?? [];
    return {
      candidates: c.length,
      ready: c.filter((x) => x.recommendation === "ready").length,
      stewards: r.filter((x) => x.standing === "steward" || x.standing === "elder").length,
      renounced: r.filter((x) => x.standing === "renounced").length,
    };
  }, [candidates.data, roster.data]);

  return (
    <div className="pb-16">
      <PageHeader
        title="Steward Indoctrination"
        subtitle="Threshold ritual and standing for users who demonstrate steward conduct."
      />

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
        <MetricCard label="Candidates" value={metrics.candidates} icon={<Users className="h-4 w-4" />} tone="info" />
        <MetricCard label="Ready" value={metrics.ready} icon={<CheckCircle2 className="h-4 w-4" />} tone="success" />
        <MetricCard label="Stewards" value={metrics.stewards} icon={<Award className="h-4 w-4" />} tone="success" />
        <MetricCard label="Renounced" value={metrics.renounced} icon={<RotateCcw className="h-4 w-4" />} tone="danger" />
      </div>

      <div className="mb-4">
        <Link
          to="/more/steward-evaluation"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
        >
          <Gauge className="h-3.5 w-3.5" />
          Open candidate evaluation
        </Link>
      </div>

      <FilterBar
        options={TABS.map((t) => ({ value: t.value, label: t.label }))}
        value={tab}
        onChange={(v) => setTab(v as Tab)}
        className="mb-6"
      />


      {isLoading ? (
        <LoadingState label="Loading induction console…" />
      ) : (
        <>
          {tab === "candidates" && (
            <CandidatesTab candidates={candidates.data ?? []} />
          )}
          {tab === "roster" && <RosterTab roster={roster.data ?? []} />}
          {tab === "oath" && <OathTab oath={oath.data} />}
          {tab === "thresholds" && (
            <ThresholdsTab kinds={kinds.data ?? []} thresholds={thresholds.data ?? []} />
          )}
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- Candidates

function CandidatesTab({ candidates }: { candidates: CandidateView[] }) {
  const [selected, setSelected] = useState<CandidateView | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const open = (c: CandidateView) => {
    setSelected(c);
    setDrawerOpen(true);
  };

  if (candidates.length === 0) {
    return (
      <EmptyState
        icon={<Users className="h-5 w-5" />}
        title="No candidates yet"
        description="Atlas will suggest candidates once observed events cross the candidate threshold."
      />
    );
  }

  return (
    <div className="space-y-3">
      {candidates.map((c) => (
        <ModuleCard
          key={c.user_id}
          title={c.full_name ?? "Unnamed user"}
          subtitle={c.email ?? c.user_id}
          onClick={() => open(c)}
          meta={
            <StatusPill tone={c.recommendation === "ready" ? "success" : "info"}>
              {c.recommendation === "ready" ? "Ready" : "Candidate"}
            </StatusPill>
          }
        >
          <div className="grid grid-cols-3 gap-2 text-xs text-muted-foreground mt-2">
            <div className="surface rounded-lg p-2 text-center">
              <p className="font-semibold text-foreground">{c.score.toFixed(1)}</p>
              <p>Score</p>
            </div>
            <div className="surface rounded-lg p-2 text-center">
              <p className="font-semibold text-foreground">{c.observation_count}</p>
              <p>Events</p>
            </div>
            <div className="surface rounded-lg p-2 text-center">
              <p className="font-semibold text-foreground">
                {c.last_observation_at ? new Date(c.last_observation_at).toLocaleDateString() : "—"}
              </p>
              <p>Last seen</p>
            </div>
          </div>
        </ModuleCard>
      ))}

      <CandidateDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} candidate={selected} />
    </div>
  );
}

function CandidateDrawer({
  open,
  onClose,
  candidate,
}: {
  open: boolean;
  onClose: () => void;
  candidate: CandidateView | null;
}) {
  const qc = useQueryClient();
  const doAck = useServerFn(recordOathAcknowledgement);
  const doGrant = useServerFn(grantStewardStanding);
  const oathQuery = useQuery({
    queryKey: ["steward-induction", "oath"],
    queryFn: () => useServerFn(getActiveOathVersion)() as Promise<StewardOathVersionRow>,
    enabled: open,
  });

  const ack = useMutation({
    mutationFn: () => doAck({ data: { user_id: candidate!.user_id, oath_version_id: oathQuery.data?.id ?? "" } }),
    onSuccess: () => {
      toast.success("Oath acknowledged");
      qc.invalidateQueries({ queryKey: ["steward-induction"] });
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const grant = useMutation({
    mutationFn: () =>
      doGrant({
        data: {
          user_id: candidate!.user_id,
          standing: "steward",
          reason: "Inducted from Steward Indoctrination console",
        },
      }),
    onSuccess: () => {
      toast.success("Steward standing granted");
      qc.invalidateQueries({ queryKey: ["steward-induction"] });
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (!candidate) return null;

  return (
    <SideDrawer open={open} onClose={onClose} title={candidate.full_name ?? "Candidate"}>
      <div className="space-y-4">
        <div className="surface rounded-2xl border border-border p-4">
          <p className="text-xs uppercase tracking-wide text-muted-foreground">Readiness</p>
          <p className="text-3xl font-bold mt-1">{candidate.score.toFixed(1)}</p>
          <StatusPill tone={candidate.recommendation === "ready" ? "success" : "info"} className="mt-2">
            {candidate.recommendation === "ready" ? "Ready for induction" : "Suggested candidate"}
          </StatusPill>
        </div>

        <div className="space-y-2">
          <button
            onClick={() => ack.mutate()}
            disabled={ack.isPending || !oathQuery.data?.id}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-secondary hover:bg-secondary/80 text-secondary-foreground py-3 font-medium disabled:opacity-50"
          >
            <ScrollText className="h-4 w-4" />
            Record oath acknowledgement
          </button>
          <button
            onClick={() => grant.mutate()}
            disabled={grant.isPending}
            className="w-full flex items-center justify-center gap-2 rounded-xl gradient-primary text-primary-foreground py-3 font-medium shadow-glow disabled:opacity-50"
          >
            <Award className="h-4 w-4" />
            Grant steward standing
          </button>
        </div>

        <p className="text-xs text-muted-foreground leading-relaxed">
          Granting standing is a human decision. The readiness score is evidence, not authority.
        </p>
      </div>
    </SideDrawer>
  );
}

// ---------------------------------------------------------------- Roster

function RosterTab({ roster }: { roster: Array<{
  user_id: string;
  full_name: string | null;
  avatar_url: string | null;
  standing: StewardStandingValue;
  score: number;
  inducted_at: string | null;
  inducted_by: string | null;
  revoked_at: string | null;
  reason: string | null;
}> }) {
  const qc = useQueryClient();
  const doRevoke = useServerFn(revokeStewardStanding);

  const revoke = useMutation({
    mutationFn: (user_id: string) =>
      doRevoke({ data: { user_id, reason: "Revoked from Steward Indoctrination console" } }),
    onSuccess: () => {
      toast.success("Standing revoked");
      qc.invalidateQueries({ queryKey: ["steward-induction"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (roster.length === 0) {
    return (
      <EmptyState
        icon={<Award className="h-5 w-5" />}
        title="No stewards on record"
        description="Induct candidates to build the steward roster."
      />
    );
  }

  return (
    <div className="space-y-2">
      {roster.map((r) => (
        <ListRow
          key={r.user_id}
          leading={
            <div
              className={cn(
                "h-9 w-9 rounded-full grid place-items-center border",
                r.standing === "renounced"
                  ? "bg-destructive/10 border-destructive/30 text-destructive"
                  : "bg-success/10 border-success/30 text-success",
              )}
            >
              {r.avatar_url ? (
                <img src={r.avatar_url} alt="" className="h-full w-full rounded-full object-cover" />
              ) : (
                <span className="text-xs font-bold">{(r.full_name ?? "?")[0]?.toUpperCase()}</span>
              )}
            </div>
          }
          title={r.full_name ?? "Unnamed user"}
          subtitle={
            r.inducted_at
              ? `Inducted ${new Date(r.inducted_at).toLocaleDateString()}`
              : r.revoked_at
                ? `Revoked ${new Date(r.revoked_at).toLocaleDateString()}`
                : "Never inducted"
          }
          trailing={
            <div className="flex items-center gap-2">
              <StatusPill tone={STANDING_TONE[r.standing]}>
                <span className="flex items-center gap-1">
                  {STANDING_ICON[r.standing]}
                  {r.standing}
                </span>
              </StatusPill>
              {(r.standing === "steward" || r.standing === "elder") && (
                <button
                  onClick={() => revoke.mutate(r.user_id)}
                  disabled={revoke.isPending}
                  className="ml-1 text-xs text-destructive hover:underline"
                >
                  Revoke
                </button>
              )}
            </div>
          }
        />
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- Oath

function OathTab({ oath }: { oath: StewardOathVersionRow | undefined }) {
  const qc = useQueryClient();
  const save = useServerFn(upsertOathVersion);
  const [form, setForm] = useState({
    title: oath?.title ?? "If—",
    oath_text: oath?.oath_text ?? "",
    media_link: oath?.media_link ?? "",
  });

  const mutation = useMutation({
    mutationFn: () =>
      save({
        data: {
          version: 1,
          title: form.title,
          oath_text: form.oath_text,
          media_link: form.media_link || null,
          is_active: true,
        },
      }),
    onSuccess: () => {
      toast.success("Oath version saved");
      qc.invalidateQueries({ queryKey: ["steward-induction", "oath"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="space-y-4">
      <ModuleCard title="Active oath version" subtitle="Edit with care. The oath is a threshold ritual.">
        <div className="space-y-3 mt-3">
          <label className="block text-xs font-medium text-muted-foreground">Title</label>
          <input
            value={form.title}
            onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm"
          />

          <label className="block text-xs font-medium text-muted-foreground">Media link</label>
          <input
            value={form.media_link}
            onChange={(e) => setForm((f) => ({ ...f, media_link: e.target.value }))}
            placeholder="https://…"
            className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm"
          />

          <label className="block text-xs font-medium text-muted-foreground">Oath text</label>
          <textarea
            value={form.oath_text}
            onChange={(e) => setForm((f) => ({ ...f, oath_text: e.target.value }))}
            rows={16}
            className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm font-serif leading-relaxed"
          />

          <button
            onClick={() => mutation.mutate()}
            disabled={mutation.isPending}
            className="w-full rounded-xl gradient-primary text-primary-foreground py-2.5 font-medium shadow-glow disabled:opacity-50"
          >
            Save oath version
          </button>
        </div>
      </ModuleCard>
    </div>
  );
}

// ---------------------------------------------------------------- Thresholds

function ThresholdsTab({
  kinds,
  thresholds,
}: {
  kinds: StewardObservationKindRow[];
  thresholds: StewardThresholdRow[];
}) {
  const qc = useQueryClient();
  const saveKind = useServerFn(upsertObservationKind);
  const saveThreshold = useServerFn(upsertThreshold);

  const [kindForm, setKindForm] = useState<Partial<StewardObservationKindRow>>({
    event_name: "",
    description: "",
    weight: 1,
    window_days: null,
  });

  const [thresholdForm, setThresholdForm] = useState<Partial<StewardThresholdRow>>({
    standing: "candidate",
    min_score: 0,
    description: "",
  });

  const kindMutation = useMutation({
    mutationFn: () =>
      saveKind({
        data: {
          event_name: kindForm.event_name ?? "",
          description: kindForm.description ?? null,
          weight: Number(kindForm.weight ?? 1),
          window_days: kindForm.window_days ? Number(kindForm.window_days) : null,
        },
      }),
    onSuccess: () => {
      toast.success("Observation kind saved");
      qc.invalidateQueries({ queryKey: ["steward-induction", "kinds"] });
      setKindForm({ event_name: "", description: "", weight: 1, window_days: null });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const thresholdMutation = useMutation({
    mutationFn: () =>
      saveThreshold({
        data: {
          standing: (thresholdForm.standing ?? "candidate") as StewardStandingValue,
          min_score: Number(thresholdForm.min_score ?? 0),
          description: thresholdForm.description ?? null,
        },
      }),
    onSuccess: () => {
      toast.success("Threshold saved");
      qc.invalidateQueries({ queryKey: ["steward-induction", "thresholds"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="space-y-6">
      <ModuleCard title="Observation kinds" subtitle="How system_event names map to readiness scores.">
        <div className="space-y-2 mt-3">
          {kinds.map((k) => (
            <ListRow
              key={k.id}
              title={k.event_name}
              subtitle={k.description ?? `weight ${k.weight}`}
              trailing={<span className="text-xs font-medium">×{k.weight}</span>}
            />
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 mt-4">
          <input
            placeholder="event_name"
            value={kindForm.event_name}
            onChange={(e) => setKindForm((f) => ({ ...f, event_name: e.target.value }))}
            className="rounded-xl border border-border bg-surface px-3 py-2 text-sm"
          />
          <input
            placeholder="description"
            value={kindForm.description ?? ""}
            onChange={(e) => setKindForm((f) => ({ ...f, description: e.target.value }))}
            className="rounded-xl border border-border bg-surface px-3 py-2 text-sm"
          />
          <input
            type="number"
            step="0.1"
            placeholder="weight"
            value={kindForm.weight ?? ""}
            onChange={(e) => setKindForm((f) => ({ ...f, weight: Number(e.target.value) }))}
            className="rounded-xl border border-border bg-surface px-3 py-2 text-sm"
          />
          <button
            onClick={() => kindMutation.mutate()}
            disabled={kindMutation.isPending || !kindForm.event_name}
            className="rounded-xl bg-secondary hover:bg-secondary/80 text-secondary-foreground py-2 font-medium disabled:opacity-50"
          >
            Add kind
          </button>
        </div>
      </ModuleCard>

      <ModuleCard title="Standing thresholds" subtitle="Minimum score required for each standing recommendation.">
        <div className="space-y-2 mt-3">
          {thresholds.map((t) => (
            <ListRow
              key={t.id}
              title={t.standing}
              subtitle={t.description ?? ""}
              trailing={<span className="text-xs font-medium">≥ {t.min_score}</span>}
            />
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mt-4">
          <select
            value={thresholdForm.standing}
            onChange={(e) => setThresholdForm((f) => ({ ...f, standing: e.target.value as StewardStandingValue }))}
            className="rounded-xl border border-border bg-surface px-3 py-2 text-sm"
          >
            <option value="candidate">candidate</option>
            <option value="aspirant">aspirant</option>
            <option value="steward">steward</option>
            <option value="elder">elder</option>
          </select>
          <input
            type="number"
            step="0.1"
            placeholder="min_score"
            value={thresholdForm.min_score ?? ""}
            onChange={(e) => setThresholdForm((f) => ({ ...f, min_score: Number(e.target.value) }))}
            className="rounded-xl border border-border bg-surface px-3 py-2 text-sm"
          />
          <button
            onClick={() => thresholdMutation.mutate()}
            disabled={thresholdMutation.isPending}
            className="rounded-xl bg-secondary hover:bg-secondary/80 text-secondary-foreground py-2 font-medium disabled:opacity-50"
          >
            Set threshold
          </button>
        </div>
      </ModuleCard>
    </div>
  );
}
