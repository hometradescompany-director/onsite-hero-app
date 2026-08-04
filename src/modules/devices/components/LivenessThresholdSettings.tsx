// Liveness threshold configuration — the human dial on the freshness ladder.
import { useEffect, useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { SlidersHorizontal, RotateCcw, Save, Check } from "lucide-react";
import { HtcCard, SectionHeader } from "@/components/htc";
import {
  listLivenessPolicies, saveLivenessPolicy, resetLivenessPolicy,
} from "../lib/thresholds.functions";
import {
  POLICY_KINDS, POLICY_KIND_LABELS, DEFAULT_POLICIES, defaultPolicyFor,
  validatePolicy, isCustomised, formatDuration,
  type LivenessPolicy, type LivenessPolicyMap, type PolicyKind,
} from "../lib/thresholds";

type Draft = Record<PolicyKind, { interval: string; idle: string; stale: string }>;

function toDraft(policies: LivenessPolicyMap): Draft {
  return POLICY_KINDS.reduce((acc, kind) => {
    const p = policies[kind] ?? defaultPolicyFor(kind);
    acc[kind] = {
      interval: String(p.expectedIntervalSeconds),
      idle: String(p.idleFactor),
      stale: String(p.staleFactor),
    };
    return acc;
  }, {} as Draft);
}

function parseDraft(d: Draft[PolicyKind]): Partial<LivenessPolicy> {
  const num = (v: string) => (v.trim() === "" ? NaN : Number(v));
  return {
    expectedIntervalSeconds: num(d.interval),
    idleFactor: num(d.idle),
    staleFactor: num(d.stale),
  };
}

export function LivenessThresholdSettings() {
  const fetchPolicies = useServerFn(listLivenessPolicies);
  const doSave = useServerFn(saveLivenessPolicy);
  const doReset = useServerFn(resetLivenessPolicy);
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Draft>(() => toDraft(DEFAULT_POLICIES));

  const query = useQuery({
    queryKey: ["devices.liveness.policies"],
    queryFn: () => fetchPolicies(),
    staleTime: 60_000,
  });

  const policies = (query.data?.policies ?? DEFAULT_POLICIES) as LivenessPolicyMap;

  useEffect(() => {
    if (query.data?.policies) setDraft(toDraft(query.data.policies as LivenessPolicyMap));
  }, [query.data]);

  const save = useMutation({
    mutationFn: async (kind: PolicyKind) => {
      const parsed = parseDraft(draft[kind]);
      return doSave({
        data: {
          kind,
          expectedIntervalSeconds: parsed.expectedIntervalSeconds as number,
          idleFactor: parsed.idleFactor as number,
          staleFactor: parsed.staleFactor as number,
        },
      });
    },
    onSuccess: () => {
      toast.success("Thresholds saved — the ladder re-derives on the next read.");
      qc.invalidateQueries({ queryKey: ["devices.liveness.policies"] });
      qc.invalidateQueries({ queryKey: ["devices"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const reset = useMutation({
    mutationFn: async (kind: PolicyKind) => doReset({ data: { kind } }),
    onSuccess: () => {
      toast.success("Restored the safe default.");
      qc.invalidateQueries({ queryKey: ["devices.liveness.policies"] });
      qc.invalidateQueries({ queryKey: ["devices"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const customisedCount = useMemo(
    () => POLICY_KINDS.filter((k) => isCustomised(k, policies[k] ?? defaultPolicyFor(k))).length,
    [policies],
  );

  return (
    <div className="px-4 pt-8">
      <SectionHeader
        eyebrow="Policy, not derivation — defaults apply until you change them"
        title="Liveness thresholds"
      />

      <HtcCard>
        <button
          onClick={() => setOpen((v) => !v)}
          className="flex w-full items-center justify-between gap-3 p-4 text-left"
          aria-expanded={open}
        >
          <span className="flex items-center gap-2 text-sm font-medium">
            <SlidersHorizontal className="h-4 w-4 text-primary" />
            Configure per device kind
          </span>
          <span className="text-[11px] text-muted-foreground">
            {customisedCount === 0 ? "All defaults" : `${customisedCount} customised`}
          </span>
        </button>

        {open && (
          <div className="space-y-3 border-t border-border/60 p-4">
            <p className="text-[11px] leading-relaxed text-muted-foreground">
              A device is <span className="text-emerald-400">live</span> within one expected interval,{" "}
              <span className="text-sky-400">idle</span> up to the stale multiplier,{" "}
              <span className="text-amber-400">stale</span> up to the silent multiplier, then{" "}
              <span className="text-red-400">silent</span>. The silent multiplier must exceed the stale one.
            </p>

            {POLICY_KINDS.map((kind) => {
              const d = draft[kind];
              const parsed = parseDraft(d);
              const errors = validatePolicy(parsed);
              const valid = Object.keys(errors).length === 0;
              const current = policies[kind] ?? defaultPolicyFor(kind);
              const dirty =
                String(current.expectedIntervalSeconds) !== d.interval ||
                String(current.idleFactor) !== d.idle ||
                String(current.staleFactor) !== d.stale;
              const custom = isCustomised(kind, current);
              const busy = save.isPending || reset.isPending;

              const set = (field: "interval" | "idle" | "stale", value: string) =>
                setDraft((prev) => ({ ...prev, [kind]: { ...prev[kind], [field]: value } }));

              return (
                <div key={kind} className="rounded-xl border border-border/60 bg-background/40 p-3">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <p className="text-sm font-medium">{POLICY_KIND_LABELS[kind]}</p>
                    <span className={`rounded-full border px-2 py-0.5 text-[10px] ${
                      custom
                        ? "border-primary/30 bg-primary/10 text-primary"
                        : "border-border text-muted-foreground"
                    }`}>
                      {custom ? "Customised" : "Default"}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <label className="block">
                      <span className="text-[10px] uppercase tracking-wide text-muted-foreground">Interval (s)</span>
                      <input
                        type="number" inputMode="numeric" min={30} max={604800} step={30}
                        value={d.interval}
                        onChange={(e) => set("interval", e.target.value)}
                        aria-label={`${POLICY_KIND_LABELS[kind]} expected heartbeat interval in seconds`}
                        aria-invalid={Boolean(errors.expectedIntervalSeconds)}
                        className={`mt-1 w-full rounded-lg border bg-background/60 px-2 py-1.5 text-sm outline-none focus:border-primary/50 ${
                          errors.expectedIntervalSeconds ? "border-red-500/50" : "border-border"
                        }`}
                      />
                    </label>
                    <label className="block">
                      <span className="text-[10px] uppercase tracking-wide text-muted-foreground">Stale ×</span>
                      <input
                        type="number" inputMode="decimal" min={1.01} max={1000} step={0.5}
                        value={d.idle}
                        onChange={(e) => set("idle", e.target.value)}
                        aria-label={`${POLICY_KIND_LABELS[kind]} stale threshold multiplier`}
                        aria-invalid={Boolean(errors.idleFactor)}
                        className={`mt-1 w-full rounded-lg border bg-background/60 px-2 py-1.5 text-sm outline-none focus:border-primary/50 ${
                          errors.idleFactor ? "border-red-500/50" : "border-border"
                        }`}
                      />
                    </label>
                    <label className="block">
                      <span className="text-[10px] uppercase tracking-wide text-muted-foreground">Silent ×</span>
                      <input
                        type="number" inputMode="decimal" min={1.01} max={10000} step={1}
                        value={d.stale}
                        onChange={(e) => set("stale", e.target.value)}
                        aria-label={`${POLICY_KIND_LABELS[kind]} silent threshold multiplier`}
                        aria-invalid={Boolean(errors.staleFactor)}
                        className={`mt-1 w-full rounded-lg border bg-background/60 px-2 py-1.5 text-sm outline-none focus:border-primary/50 ${
                          errors.staleFactor ? "border-red-500/50" : "border-border"
                        }`}
                      />
                    </label>
                  </div>

                  {Object.values(errors).length > 0 ? (
                    <ul className="mt-2 space-y-0.5">
                      {Object.values(errors).map((msg) => (
                        <li key={msg} className="text-[11px] text-red-400">{msg}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-2 text-[11px] text-muted-foreground">
                      Live under {formatDuration(parsed.expectedIntervalSeconds as number)} ·
                      {" "}stale after {formatDuration((parsed.expectedIntervalSeconds as number) * (parsed.idleFactor as number))} ·
                      {" "}silent after {formatDuration((parsed.expectedIntervalSeconds as number) * (parsed.staleFactor as number))}
                    </p>
                  )}

                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      disabled={!valid || !dirty || busy}
                      onClick={() => save.mutate(kind)}
                      className="flex items-center gap-1.5 rounded-lg border border-border bg-background/40 px-3 py-1.5 text-xs transition hover:border-primary/40 hover:text-primary disabled:opacity-40"
                    >
                      {dirty ? <Save className="h-3.5 w-3.5" /> : <Check className="h-3.5 w-3.5" />}
                      {dirty ? "Save" : "Saved"}
                    </button>
                    {custom && (
                      <button
                        disabled={busy}
                        onClick={() => reset.mutate(kind)}
                        className="flex items-center gap-1.5 rounded-lg border border-border bg-background/40 px-3 py-1.5 text-xs text-muted-foreground transition hover:border-primary/40 hover:text-foreground disabled:opacity-40"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Restore default
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </HtcCard>
    </div>
  );
}
