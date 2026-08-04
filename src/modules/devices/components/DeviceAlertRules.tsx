// Devices — alert rule configuration and preview panel.
//
// A rule is a human declaring, in advance, which quiet is worth waking
// someone for. Nothing here derives freshness; it only edits the declaration
// and shows what would fire right now.
import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { BellRing, Plus, Trash2, Save, Play, Users, X } from "lucide-react";
import { HtcCard, SectionHeader } from "@/components/htc";
import {
  listDeviceAlertRules, saveDeviceAlertRule, deleteDeviceAlertRule,
  setDeviceAlertRuleEnabled, evaluateDeviceAlerts,
} from "../lib/alert-rules.functions";
import {
  ALERT_TRIGGERS, ALERT_TRIGGER_LABELS, ALERT_TRIGGER_HINTS,
  validateAlertRule, describeRule, formatSeconds,
  type AlertRule, type AlertRuleErrors, type AlertTrigger, type PlannedAlert,
} from "../lib/alert-rules";
import { POLICY_KINDS, POLICY_KIND_LABELS, type PolicyKind } from "../lib/thresholds";

interface Draft {
  id: string | null;
  name: string;
  trigger: AlertTrigger;
  kind: PolicyKind | "";
  minDurationSeconds: string;
  minOverdueFactor: string;
  subscriberUserIds: string[];
}

const EMPTY_DRAFT: Draft = {
  id: null,
  name: "",
  trigger: "silent",
  kind: "",
  minDurationSeconds: "3600",
  minOverdueFactor: "",
  subscriberUserIds: [],
};

function draftToCandidate(d: Draft) {
  return {
    name: d.name,
    trigger: d.trigger,
    kind: d.kind === "" ? null : d.kind,
    minDurationSeconds: d.minDurationSeconds.trim() === "" ? NaN : Number(d.minDurationSeconds),
    minOverdueFactor: d.minOverdueFactor.trim() === "" ? null : Number(d.minOverdueFactor),
    subscriberUserIds: d.subscriberUserIds,
  };
}

function ruleToDraft(rule: AlertRule): Draft {
  return {
    id: rule.id,
    name: rule.name,
    trigger: rule.trigger,
    kind: rule.kind ?? "",
    minDurationSeconds: String(rule.minDurationSeconds),
    minOverdueFactor: rule.minOverdueFactor === null ? "" : String(rule.minOverdueFactor),
    subscriberUserIds: [...rule.subscriberUserIds],
  };
}

const FIELD = "w-full rounded-lg border border-border bg-background/40 px-3 py-2 text-sm outline-none transition focus:border-primary/50";

export function DeviceAlertRules() {
  const fetchRules = useServerFn(listDeviceAlertRules);
  const doSave = useServerFn(saveDeviceAlertRule);
  const doDelete = useServerFn(deleteDeviceAlertRule);
  const doToggle = useServerFn(setDeviceAlertRuleEnabled);
  const doEvaluate = useServerFn(evaluateDeviceAlerts);
  const qc = useQueryClient();

  const [draft, setDraft] = useState<Draft | null>(null);
  const [preview, setPreview] = useState<PlannedAlert[] | null>(null);

  const query = useQuery({
    queryKey: ["devices.alert.rules"],
    queryFn: () => fetchRules(),
    staleTime: 30_000,
  });

  const rules = (query.data?.rules ?? []) as AlertRule[];
  const operators = query.data?.operators ?? [];
  const operatorName = useMemo(() => {
    const map = new Map(operators.map((o) => [o.id, o.name]));
    return (id: string) => map.get(id) ?? "Unknown operator";
  }, [operators]);

  const errors: AlertRuleErrors = draft ? validateAlertRule(draftToCandidate(draft)) : {};
  const canSave = draft !== null && Object.keys(errors).length === 0;

  const invalidate = () => qc.invalidateQueries({ queryKey: ["devices.alert.rules"] });

  const save = useMutation({
    mutationFn: async () => {
      const c = draftToCandidate(draft!);
      return doSave({
        data: {
          id: draft!.id,
          name: c.name,
          trigger: c.trigger,
          kind: c.kind,
          minDurationSeconds: c.minDurationSeconds,
          minOverdueFactor: c.minOverdueFactor,
          subscriberUserIds: c.subscriberUserIds,
        },
      });
    },
    onSuccess: () => { toast.success("Alert rule saved"); setDraft(null); invalidate(); },
    onError: (e: Error) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: (id: string) => doDelete({ data: { id } }),
    onSuccess: () => { toast.success("Alert rule removed"); invalidate(); },
    onError: (e: Error) => toast.error(e.message),
  });

  const toggle = useMutation({
    mutationFn: (v: { id: string; enabled: boolean }) => doToggle({ data: v }),
    onSuccess: () => invalidate(),
    onError: (e: Error) => toast.error(e.message),
  });

  const evaluate = useMutation({
    mutationFn: (dryRun: boolean) => doEvaluate({ data: { dryRun } }),
    onSuccess: (res: any, dryRun) => {
      setPreview(res.alerts ?? []);
      toast.success(
        dryRun
          ? `${res.planned} alert${res.planned === 1 ? "" : "s"} would fire across ${res.scanned} devices`
          : `${res.emitted} alert${res.emitted === 1 ? "" : "s"} raised (${res.planned} matched)`,
      );
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const toggleSubscriber = (id: string) => {
    setDraft((d) => d && ({
      ...d,
      subscriberUserIds: d.subscriberUserIds.includes(id)
        ? d.subscriberUserIds.filter((s) => s !== id)
        : [...d.subscriberUserIds, id],
    }));
  };

  return (
    <HtcCard className="p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SectionHeader
          icon={BellRing}
          title="Alert rules"
          subtitle="Who gets notified when a device goes silent or stays stale"
        />
        <div className="flex gap-2">
          <button
            onClick={() => evaluate.mutate(true)}
            disabled={evaluate.isPending}
            className="flex items-center gap-1.5 rounded-lg border border-border bg-background/40 px-3 py-1.5 text-xs transition hover:border-primary/40 hover:text-primary disabled:opacity-50"
          >
            <Play className="h-3.5 w-3.5" /> Preview
          </button>
          <button
            onClick={() => evaluate.mutate(false)}
            disabled={evaluate.isPending}
            className="flex items-center gap-1.5 rounded-lg border border-primary/40 bg-primary/10 px-3 py-1.5 text-xs text-primary transition hover:bg-primary/20 disabled:opacity-50"
          >
            <BellRing className="h-3.5 w-3.5" /> Run now
          </button>
          <button
            onClick={() => { setDraft({ ...EMPTY_DRAFT }); setPreview(null); }}
            className="flex items-center gap-1.5 rounded-lg border border-border bg-background/40 px-3 py-1.5 text-xs transition hover:border-primary/40 hover:text-primary"
          >
            <Plus className="h-3.5 w-3.5" /> New rule
          </button>
        </div>
      </div>

      {/* ---- Editor ---- */}
      {draft && (
        <div className="mt-4 space-y-3 rounded-xl border border-primary/25 bg-background/30 p-4">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium">{draft.id ? "Edit rule" : "New rule"}</p>
            <button onClick={() => setDraft(null)} className="text-muted-foreground transition hover:text-foreground">
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1 text-xs">
              <span className="text-muted-foreground">Rule name</span>
              <input
                className={FIELD}
                value={draft.name}
                placeholder="Sensors offline overnight"
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              />
              {errors.name && <span className="text-red-400">{errors.name}</span>}
            </label>

            <label className="space-y-1 text-xs">
              <span className="text-muted-foreground">Trigger</span>
              <select
                className={FIELD}
                value={draft.trigger}
                onChange={(e) => setDraft({ ...draft, trigger: e.target.value as AlertTrigger })}
              >
                {ALERT_TRIGGERS.map((t) => (
                  <option key={t} value={t}>{ALERT_TRIGGER_LABELS[t]}</option>
                ))}
              </select>
              <span className="text-muted-foreground">{ALERT_TRIGGER_HINTS[draft.trigger]}</span>
            </label>

            <label className="space-y-1 text-xs">
              <span className="text-muted-foreground">Device kind</span>
              <select
                className={FIELD}
                value={draft.kind}
                onChange={(e) => setDraft({ ...draft, kind: e.target.value as PolicyKind | "" })}
              >
                <option value="">All kinds</option>
                {POLICY_KINDS.map((k) => (
                  <option key={k} value={k}>{POLICY_KIND_LABELS[k]}</option>
                ))}
              </select>
            </label>

            <label className="space-y-1 text-xs">
              <span className="text-muted-foreground">Persist for (seconds past threshold)</span>
              <input
                className={FIELD}
                inputMode="numeric"
                value={draft.minDurationSeconds}
                onChange={(e) => setDraft({ ...draft, minDurationSeconds: e.target.value })}
              />
              {errors.minDurationSeconds
                ? <span className="text-red-400">{errors.minDurationSeconds}</span>
                : <span className="text-muted-foreground">
                    {formatSeconds(Number(draft.minDurationSeconds) || 0)} beyond the rung's entry point
                  </span>}
            </label>

            <label className="space-y-1 text-xs sm:col-span-2">
              <span className="text-muted-foreground">Minimum overdue multiplier (optional)</span>
              <input
                className={FIELD}
                inputMode="decimal"
                placeholder="Leave blank for none"
                value={draft.minOverdueFactor}
                onChange={(e) => setDraft({ ...draft, minOverdueFactor: e.target.value })}
              />
              {errors.minOverdueFactor && <span className="text-red-400">{errors.minOverdueFactor}</span>}
            </label>
          </div>

          <div className="space-y-1.5 text-xs">
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <Users className="h-3.5 w-3.5" /> Notify these operators
            </span>
            <div className="flex flex-wrap gap-1.5">
              {operators.length === 0 && (
                <span className="text-muted-foreground">No operator profiles available.</span>
              )}
              {operators.map((o) => {
                const on = draft.subscriberUserIds.includes(o.id);
                return (
                  <button
                    key={o.id}
                    onClick={() => toggleSubscriber(o.id)}
                    className={`rounded-full border px-3 py-1 transition ${
                      on
                        ? "border-primary/40 bg-primary/15 text-primary"
                        : "border-border bg-background/40 text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {o.name}
                  </button>
                );
              })}
            </div>
            {errors.subscriberUserIds && <span className="text-red-400">{errors.subscriberUserIds}</span>}
          </div>

          <button
            onClick={() => save.mutate()}
            disabled={!canSave || save.isPending}
            className="flex items-center gap-1.5 rounded-lg border border-primary/40 bg-primary/10 px-3 py-1.5 text-xs text-primary transition hover:bg-primary/20 disabled:opacity-40"
          >
            <Save className="h-3.5 w-3.5" /> Save rule
          </button>
        </div>
      )}

      {/* ---- Rule list ---- */}
      <div className="mt-4 space-y-2">
        {query.isLoading && <p className="text-sm text-muted-foreground">Loading rules…</p>}
        {!query.isLoading && rules.length === 0 && (
          <p className="text-sm text-muted-foreground">
            No alert rules yet. Silence is being recorded, but nobody is being told about it.
          </p>
        )}
        {rules.map((rule) => (
          <div key={rule.id} className="rounded-xl border border-border bg-background/30 p-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium">{rule.name}</span>
                  <span className={`rounded-full border px-2 py-0.5 text-[10px] uppercase tracking-wide ${
                    rule.trigger === "silent"
                      ? "border-red-500/30 bg-red-500/15 text-red-400"
                      : "border-amber-500/30 bg-amber-500/15 text-amber-400"
                  }`}>
                    {ALERT_TRIGGER_LABELS[rule.trigger]}
                  </span>
                  {!rule.enabled && (
                    <span className="rounded-full border border-border px-2 py-0.5 text-[10px] uppercase tracking-wide text-muted-foreground">
                      Paused
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-muted-foreground">{describeRule(rule)}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {rule.subscriberUserIds.map(operatorName).join(", ")}
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => toggle.mutate({ id: rule.id, enabled: !rule.enabled })}
                  className="rounded-lg border border-border bg-background/40 px-3 py-1.5 text-xs transition hover:border-primary/40 hover:text-primary"
                >
                  {rule.enabled ? "Pause" : "Enable"}
                </button>
                <button
                  onClick={() => { setDraft(ruleToDraft(rule)); setPreview(null); }}
                  className="rounded-lg border border-border bg-background/40 px-3 py-1.5 text-xs transition hover:border-primary/40 hover:text-primary"
                >
                  Edit
                </button>
                <button
                  onClick={() => remove.mutate(rule.id)}
                  className="flex items-center gap-1 rounded-lg border border-border bg-background/40 px-3 py-1.5 text-xs text-red-400 transition hover:border-red-500/40"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* ---- Preview / last run ---- */}
      {preview && (
        <div className="mt-4 rounded-xl border border-border bg-background/30 p-3">
          <p className="text-xs font-medium text-muted-foreground">
            {preview.length === 0
              ? "Nothing matches right now — the fleet is inside every configured threshold."
              : `${preview.length} device${preview.length === 1 ? "" : "s"} currently match a rule`}
          </p>
          <div className="mt-2 space-y-1.5">
            {preview.map((a) => (
              <div key={a.dedupKey} className="flex flex-wrap items-center gap-2 text-xs">
                <span className={`rounded-full border px-2 py-0.5 ${
                  a.severity === "critical"
                    ? "border-red-500/30 bg-red-500/15 text-red-400"
                    : "border-amber-500/30 bg-amber-500/15 text-amber-400"
                }`}>
                  {a.liveness}
                </span>
                <span className="font-medium">{a.deviceName ?? a.deviceKey}</span>
                <span className="text-muted-foreground">
                  {a.ruleName} · quiet {formatSeconds(a.ageSeconds)} ({formatSeconds(a.dwellSeconds)} past threshold)
                </span>
                <span className="text-muted-foreground">→ {a.subscriberUserIds.map(operatorName).join(", ")}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </HtcCard>
  );
}
