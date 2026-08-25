// Software Hub — scheduled re-observation of the GitHub installation surface.
//
// The watch re-runs the same read-only inspection on an interval and raises a
// notice when app authentication or repository selection moves. It never
// changes anything on GitHub.
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { BellRing, CheckCheck, Clock, Loader2, PlayCircle, Radar } from "lucide-react";
import { HtcCard, SectionHeader } from "@/components/htc";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import {
  acknowledgeGithubWatchAlerts,
  getGithubWatchState,
  runGithubWatchNow,
  saveGithubWatch,
  type WatchStateView,
} from "@/modules/software/github-watch.functions";

const INTERVAL_OPTIONS = [
  { value: "60", label: "Every hour" },
  { value: "360", label: "Every 6 hours" },
  { value: "720", label: "Every 12 hours" },
  { value: "1440", label: "Daily" },
  { value: "10080", label: "Weekly" },
];

const SEVERITY_STYLE: Record<string, string> = {
  critical: "border-red-500/30 bg-red-500/10 text-red-300",
  attention: "border-amber-500/30 bg-amber-500/10 text-amber-300",
  advisory: "border-sky-500/30 bg-sky-500/10 text-sky-300",
};

function when(iso: string | null): string {
  return iso ? new Date(iso).toLocaleString() : "not yet";
}

export function GithubWatchPanel({ focusAccount }: { focusAccount: string }) {
  const queryClient = useQueryClient();
  const getState = useServerFn(getGithubWatchState);
  const save = useServerFn(saveGithubWatch);
  const runNow = useServerFn(runGithubWatchNow);
  const ack = useServerFn(acknowledgeGithubWatchAlerts);

  const queryKey = ["github-watch-state", focusAccount];
  const { data, isLoading } = useQuery<WatchStateView>({
    queryKey,
    queryFn: () => getState({ data: { focusAccount } }) as Promise<WatchStateView>,
    refetchInterval: 120_000,
  });

  const [enabled, setEnabled] = useState(false);
  const [interval, setIntervalMinutes] = useState("360");

  useEffect(() => {
    if (!data) return;
    setEnabled(data.exists && data.enabled);
    setIntervalMinutes(String(data.intervalMinutes));
  }, [data]);

  const invalidate = () => void queryClient.invalidateQueries({ queryKey });

  const saveMutation = useMutation({
    mutationFn: (next: { enabled: boolean; intervalMinutes: number }) =>
      save({ data: { focusAccount, ...next } }),
    onSuccess: (_r, vars) => {
      invalidate();
      toast.success(vars.enabled ? "Automatic re-observation on" : "Automatic re-observation paused", {
        description: vars.enabled
          ? `Atlas will re-observe ${focusAccount} on the chosen interval and notify you on change.`
          : "The schedule is kept, but no further automatic observations will run.",
      });
    },
    onError: (e) => toast.error("Could not save the watch", { description: (e as Error).message }),
  });

  const runMutation = useMutation({
    mutationFn: () => runNow({ data: { focusAccount } }) as Promise<{ changed: boolean; changeCount: number; status: string }>,
    onSuccess: (r) => {
      invalidate();
      if (r.changed) {
        toast.warning(`${r.changeCount} change${r.changeCount === 1 ? "" : "s"} observed`, {
          description: "See the notices below for what moved.",
        });
      } else {
        toast.success("Re-observed — nothing changed", {
          description: `Status: ${r.status}.`,
        });
      }
    },
    onError: (e) => toast.error("Re-observation failed", { description: (e as Error).message }),
  });

  const ackMutation = useMutation({
    mutationFn: () => ack({ data: { focusAccount } }),
    onSuccess: () => {
      invalidate();
      toast.success("Notices acknowledged", { description: "They stay on the record, marked as seen." });
    },
    onError: (e) => toast.error("Could not acknowledge", { description: (e as Error).message }),
  });

  const unseen = data?.unacknowledgedCount ?? 0;

  return (
    <HtcCard variant="glass" className="p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Radar className={cn("h-4 w-4", enabled ? "text-emerald-400" : "text-muted-foreground")} />
          <SectionHeader title="Scheduled re-observation" />
        </div>
        {unseen > 0 && (
          <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[10px] font-medium text-amber-300">
            <BellRing className="h-3 w-3" />
            {unseen} unread notice{unseen === 1 ? "" : "s"}
          </span>
        )}
      </div>

      <p className="text-[11px] leading-relaxed text-muted-foreground">
        Atlas re-runs this same read-only inspection on an interval, keeps a fingerprint of what it
        saw, and raises a notice when app authentication, permissions, or repository selection
        changes. Nothing is installed, granted, or revoked on your behalf.
      </p>

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <Switch
            id="watch-enabled"
            checked={enabled}
            disabled={isLoading || saveMutation.isPending}
            onCheckedChange={(v) => {
              setEnabled(v);
              saveMutation.mutate({ enabled: v, intervalMinutes: Number(interval) });
            }}
          />
          <Label htmlFor="watch-enabled" className="text-[12px]">
            Watch this account
          </Label>
        </div>

        <Select
          value={interval}
          disabled={saveMutation.isPending}
          onValueChange={(v) => {
            setIntervalMinutes(v);
            saveMutation.mutate({ enabled, intervalMinutes: Number(v) });
          }}
        >
          <SelectTrigger className="h-8 w-[160px] text-[12px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {INTERVAL_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value} className="text-[12px]">
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Button
          size="sm"
          variant="outline"
          disabled={!data?.exists || runMutation.isPending}
          onClick={() => runMutation.mutate()}
        >
          {runMutation.isPending ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <PlayCircle className="h-3.5 w-3.5" />
          )}
          Run check now
        </Button>

        {unseen > 0 && (
          <Button
            size="sm"
            variant="ghost"
            disabled={ackMutation.isPending}
            onClick={() => ackMutation.mutate()}
          >
            <CheckCheck className="h-3.5 w-3.5" />
            Mark all seen
          </Button>
        )}
      </div>

      {data?.exists && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-mono text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3 w-3" /> last run {when(data.lastRunAt)}
          </span>
          <span>status {data.lastRunStatus ?? "unobserved"}</span>
          <span>next due {enabled ? when(data.nextRunAt) : "paused"}</span>
        </div>
      )}

      {data && data.alerts.length > 0 && (
        <div className="space-y-2">
          <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Change notices</p>
          {data.alerts.map((a) => (
            <div
              key={a.id}
              className={cn(
                "rounded-lg border p-3 space-y-1",
                a.acknowledgedAt ? "border-border/40 bg-background/20 opacity-70" : "border-border/60 bg-background/40",
              )}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[12px] font-medium">{a.title}</span>
                <span
                  className={cn(
                    "rounded-full border px-2 py-0.5 text-[10px] font-medium",
                    SEVERITY_STYLE[a.severity] ?? SEVERITY_STYLE.advisory,
                  )}
                >
                  {a.severity}
                </span>
              </div>
              <p className="text-[11px] leading-relaxed text-muted-foreground">{a.detail}</p>
              <div className="text-[10px] font-mono text-muted-foreground">
                {a.previousValue ?? "—"} → {a.currentValue ?? "—"} · {when(a.raisedAt)}
                {a.acknowledgedAt ? " · seen" : ""}
              </div>
            </div>
          ))}
        </div>
      )}

      {data && data.observations.length > 0 && (
        <details className="text-[11px] text-muted-foreground">
          <summary className="cursor-pointer">Observation history ({data.observations.length})</summary>
          <ul className="mt-2 space-y-1 font-mono">
            {data.observations.map((o) => (
              <li key={o.id}>
                {when(o.observedAt)} · {o.trigger} · {o.status} · {o.changed ? "changed" : "no change"}
              </li>
            ))}
          </ul>
        </details>
      )}
    </HtcCard>
  );
}
