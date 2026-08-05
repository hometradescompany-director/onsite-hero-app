import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { BellRing, Loader2, Play, Power, Trash2, X } from "lucide-react";
import {
  deleteDenialAlertSubscription,
  evaluateDenialAlertSubscriptions,
  listDenialAlertSubscriptions,
  saveDenialAlertSubscription,
  setDenialAlertSubscriptionEnabled,
} from "@/lib/cosmos-denial-alerts.functions";
import {
  DENIAL_SOURCES,
  DENIAL_SOURCE_LABELS,
  describeSubscription,
  validateDenialAlert,
  type CosmosAuditScope,
  type DenialSource,
} from "@/modules/cosmos";

interface Props {
  nodeId: string;
  nodeLabel: string;
  scope: CosmosAuditScope;
  /** Refusal stages actually observed for this body — never a fixed list. */
  stages: string[];
  /** Stage currently filtered in the drawer, prefilled into the form. */
  initialStage: string | null;
  onClose: () => void;
}

const chip = (active: boolean) =>
  `shrink-0 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
    active
      ? "gradient-primary border-transparent text-primary-foreground"
      : "border-border text-muted-foreground hover:text-foreground"
  }`;

const field =
  "w-full rounded-lg border border-border bg-background/60 px-2.5 py-1.5 text-xs outline-none focus:border-primary";

export function DenialAlertSubscribePanel({
  nodeId,
  nodeLabel,
  scope,
  stages,
  initialStage,
  onClose,
}: Props) {
  const queryClient = useQueryClient();
  const list = useServerFn(listDenialAlertSubscriptions);
  const save = useServerFn(saveDenialAlertSubscription);
  const toggle = useServerFn(setDenialAlertSubscriptionEnabled);
  const remove = useServerFn(deleteDenialAlertSubscription);
  const evaluate = useServerFn(evaluateDenialAlertSubscriptions);

  const [name, setName] = useState(`Refusals · ${nodeLabel}`);
  const [source, setSource] = useState<DenialSource | null>(null);
  const [stage, setStage] = useState<string | null>(initialStage);
  const [thresholdCount, setThresholdCount] = useState(1);
  const [windowMinutes, setWindowMinutes] = useState(15);
  const [subscribers, setSubscribers] = useState<string[]>([]);

  const { data, isLoading } = useQuery({
    queryKey: ["cosmos", "denial-alerts"],
    queryFn: () => list(),
    staleTime: 15_000,
  });

  const mine = useMemo(
    () => (data?.subscriptions ?? []).filter((s) => s.nodeId === nodeId),
    [data, nodeId],
  );

  const draft = {
    name,
    nodeId,
    source,
    stage,
    thresholdCount,
    windowMinutes,
    subscriberUserIds: subscribers,
  };
  const errors = validateDenialAlert(draft);
  const invalid = Object.keys(errors).length > 0;

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["cosmos", "denial-alerts"] });

  const saveMutation = useMutation({
    mutationFn: () =>
      save({
        data: {
          ...draft,
          nodeLabel,
          subjects: scope.subjects,
          prefixes: scope.prefixes,
          domains: scope.domains,
        },
      }),
    onSuccess: () => {
      toast.success("Subscribed — you'll be alerted when refusals occur.");
      setSubscribers([]);
      refresh();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const toggleMutation = useMutation({
    mutationFn: (v: { id: string; enabled: boolean }) => toggle({ data: v }),
    onSuccess: refresh,
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => remove({ data: { id } }),
    onSuccess: () => {
      toast.success("Subscription removed");
      refresh();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const evaluateMutation = useMutation({
    mutationFn: () => evaluate({ data: undefined as never }),
    onSuccess: (r) => {
      if (r.raised.length === 0) toast.success("No subscription is over its threshold right now.");
      else
        toast.warning(
          `${r.raised.length} alert${r.raised.length === 1 ? "" : "s"} raised on the event spine.`,
        );
      refresh();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center">
      <button
        aria-label="Close alert subscriptions"
        onClick={onClose}
        className="absolute inset-0 bg-background/80 backdrop-blur-sm"
      />
      <section className="surface relative flex max-h-[88vh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl border border-border shadow-glow sm:rounded-2xl">
        <header className="flex items-start gap-2 border-b border-border p-4">
          <BellRing className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
          <div className="min-w-0 flex-1">
            <p className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
              Denial alerts
            </p>
            <h2 className="truncate text-base font-semibold">{nodeLabel}</h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Close alert subscriptions"
            className="rounded-lg p-1 text-muted-foreground hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          <div className="space-y-2">
            <label className="block text-[10px] uppercase tracking-wider text-muted-foreground">
              Name
            </label>
            <input className={field} value={name} onChange={(e) => setName(e.target.value)} />

            <label className="block pt-1 text-[10px] uppercase tracking-wider text-muted-foreground">
              Refusal source
            </label>
            <div className="flex gap-2 overflow-x-auto">
              <button onClick={() => setSource(null)} className={chip(source === null)}>
                any
              </button>
              {DENIAL_SOURCES.map((s) => (
                <button key={s} onClick={() => setSource(s)} className={chip(source === s)}>
                  {DENIAL_SOURCE_LABELS[s]}
                </button>
              ))}
            </div>

            {stages.length > 0 && (
              <>
                <label className="block pt-1 text-[10px] uppercase tracking-wider text-muted-foreground">
                  Refusal stage
                </label>
                <div className="flex gap-2 overflow-x-auto">
                  <button onClick={() => setStage(null)} className={chip(stage === null)}>
                    any
                  </button>
                  {stages.map((s) => (
                    <button key={s} onClick={() => setStage(s)} className={chip(stage === s)}>
                      {s}
                    </button>
                  ))}
                </div>
              </>
            )}

            <div className="grid grid-cols-2 gap-2 pt-1">
              <div>
                <label className="block text-[10px] uppercase tracking-wider text-muted-foreground">
                  Refusals
                </label>
                <input
                  type="number"
                  min={1}
                  className={field}
                  value={thresholdCount}
                  onChange={(e) => setThresholdCount(Number(e.target.value))}
                />
              </div>
              <div>
                <label className="block text-[10px] uppercase tracking-wider text-muted-foreground">
                  Within (minutes)
                </label>
                <input
                  type="number"
                  min={1}
                  className={field}
                  value={windowMinutes}
                  onChange={(e) => setWindowMinutes(Number(e.target.value))}
                />
              </div>
            </div>

            <label className="block pt-1 text-[10px] uppercase tracking-wider text-muted-foreground">
              Notify
            </label>
            <div className="max-h-32 space-y-1 overflow-y-auto rounded-lg border border-border p-2">
              {(data?.operators ?? []).length === 0 ? (
                <p className="text-[11px] text-muted-foreground">
                  {isLoading ? "Loading operators…" : "No operators available."}
                </p>
              ) : (
                (data?.operators ?? []).map((op) => (
                  <label key={op.id} className="flex items-center gap-2 text-xs">
                    <input
                      type="checkbox"
                      checked={subscribers.includes(op.id)}
                      onChange={(e) =>
                        setSubscribers((prev) =>
                          e.target.checked
                            ? [...prev, op.id]
                            : prev.filter((id) => id !== op.id),
                        )
                      }
                    />
                    <span className="truncate">{op.name}</span>
                  </label>
                ))
              )}
            </div>

            {invalid && (
              <p className="text-[11px] text-destructive">{Object.values(errors)[0]}</p>
            )}

            <div className="flex gap-2 pt-1">
              <button
                onClick={() => saveMutation.mutate()}
                disabled={invalid || saveMutation.isPending}
                className="gradient-primary inline-flex flex-1 items-center justify-center gap-1 rounded-lg px-3 py-2 text-xs font-semibold text-primary-foreground disabled:cursor-not-allowed disabled:opacity-40"
              >
                {saveMutation.isPending && <Loader2 className="h-3 w-3 animate-spin" />}
                Subscribe
              </button>
              <button
                onClick={() => evaluateMutation.mutate()}
                disabled={evaluateMutation.isPending}
                className={`${chip(false)} inline-flex items-center gap-1`}
                title="Evaluate every subscription now"
              >
                {evaluateMutation.isPending ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <Play className="h-3 w-3" />
                )}
                Check now
              </button>
            </div>
          </div>

          <div className="space-y-2 border-t border-border pt-3">
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
              Watching this object · {mine.length}
            </p>
            {mine.length === 0 ? (
              <p className="text-[11px] text-muted-foreground">
                No one is alerted when access here is refused.
              </p>
            ) : (
              <ul className="space-y-2">
                {mine.map((s) => (
                  <li
                    key={s.id}
                    className="rounded-xl border border-border bg-background/40 px-3 py-2"
                  >
                    <div className="flex items-center gap-2">
                      <p className="min-w-0 flex-1 truncate text-xs font-semibold">{s.name}</p>
                      <span
                        className={`shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                          s.enabled ? "bg-success/15 text-success" : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {s.enabled ? "live" : "paused"}
                      </span>
                      <button
                        aria-label={s.enabled ? "Pause subscription" : "Resume subscription"}
                        onClick={() => toggleMutation.mutate({ id: s.id, enabled: !s.enabled })}
                        className="rounded p-1 text-muted-foreground hover:text-foreground"
                      >
                        <Power className="h-3.5 w-3.5" />
                      </button>
                      <button
                        aria-label="Delete subscription"
                        onClick={() => deleteMutation.mutate(s.id)}
                        className="rounded p-1 text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      {describeSubscription(s)} · {s.subscriberUserIds.length} notified
                      {s.lastRaisedAt
                        ? ` · last raised ${new Date(s.lastRaisedAt).toLocaleString()}`
                        : ""}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
