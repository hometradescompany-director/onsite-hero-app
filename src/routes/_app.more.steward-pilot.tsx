import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useSyncExternalStore } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Activity, ArrowLeft, Database, RefreshCw, Radio, Plus } from "lucide-react";
import { Line, LineChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/button";
import { ChartContainer, ChartTooltip, ChartTooltipContent, ChartLegend, ChartLegendContent } from "@/components/ui/chart";
import { EventStream } from "@/components/htc/EventStream";
import { useAuth } from "@/features/auth/AuthProvider";
import { stewardFeedTelemetry } from "@/modules/steward/lib/feed-notifications";
import { getStewardPilotMeasurements, recordStewardPilotMeasurement } from "@/modules/steward/lib/pilot-metrics.functions";
import { computeActivitySeries, computeCreditSeries } from "@/modules/steward/lib/pilot-metrics";

export const Route = createFileRoute("/_app/more/steward-pilot")({
  component: StewardPilotDashboard,
  head: () => ({ meta: [
    { title: "Steward Pilot — Atlas" },
    { name: "description", content: "Steward feed connection, recovery, database measurements and recorded Run credits." },
    { property: "og:title", content: "Steward Pilot — Atlas" },
    { property: "og:description", content: "Private Steward pilot health and dated activity evidence." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
});
const activityConfig = {
  feedReadsDelta: { label: "Feed statement reads Δ", color: "var(--primary)" },
  commitsDelta: { label: "Database commits Δ", color: "var(--success)" },
  rowsReadDelta: { label: "Rows fetched Δ", color: "var(--info)" },
  rowsWrittenDelta: { label: "Rows written Δ", color: "var(--warning)" },
  activeConnections: { label: "Active connections", color: "var(--primary)" },
};
const creditConfig = {
  database: { label: "Database", color: "var(--primary)" },
  functions: { label: "Functions", color: "var(--success)" },
  network: { label: "Network", color: "var(--info)" },
  storage: { label: "Storage", color: "var(--warning)" },
  realtime: { label: "Realtime", color: "var(--foreground)" },
};
const statusLabel = { idle: "Not mounted", paused: "Paused", connecting: "Connecting", connected: "Connected", reconnecting: "Reconnecting", error: "Connection error" };
function time(iso: string | null) {
  return iso ? new Date(iso).toLocaleString("en-GB", { timeZone: "UTC" }) + " UTC" : "Not recorded";
}
function number(value: number | null | undefined) {
  return value == null ? "No measurement" : value.toLocaleString("en-GB", { maximumFractionDigits: 6 });
}
const dateTick = (v: string) => new Date(v).toLocaleDateString("en-GB", { timeZone: "UTC" });

function StewardPilotDashboard() {
  const { user, loading } = useAuth();
  const read = useServerFn(getStewardPilotMeasurements);
  const record = useServerFn(recordStewardPilotMeasurement);
  const q = useQuery({ queryKey: ["steward-pilot-measurements", user?.id], queryFn: () => read(), enabled: !loading && !!user,
    refetchInterval: false, refetchIntervalInBackground: false, refetchOnWindowFocus: true, staleTime: 10_000, retry: false });
  const save = useMutation({ mutationFn: async () => {
    await record({ data: { label: "Manual database snapshot", dryRun: true, creditBasis: "requested" } });
    return record({ data: { label: "Manual database snapshot", dryRun: false, creditBasis: "requested" } });
  }, onSuccess: () => { void q.refetch(); } });
  const telemetry = useSyncExternalStore(stewardFeedTelemetry.subscribe, stewardFeedTelemetry.getSnapshot, stewardFeedTelemetry.getSnapshot);
  const [metric, setMetric] = useState<keyof typeof activityConfig>("feedReadsDelta");
  const points = q.data?.measurements ?? [];
  const activity = computeActivitySeries(points);
  const credits = computeCreditSeries(points);
  const latest = points.at(-1);
  return <main className="mx-auto w-full min-w-0 max-w-6xl space-y-8 px-4 py-6 pb-28 sm:px-6">
    <header className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-5">
      <div className="space-y-2">
        <Button asChild variant="ghost" size="sm"><Link to="/more/cloud"><ArrowLeft className="h-4 w-4" />Cloud Console</Link></Button>
        <p className="text-xs font-medium uppercase text-muted-foreground">Atlas · Stewardship</p>
        <h1 className="text-3xl font-semibold">Steward pilot</h1>
        <p className="text-sm text-muted-foreground">Connection, recovery and dated operating evidence</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => void q.refetch()} disabled={q.isFetching}><RefreshCw className="h-4 w-4" />Refresh</Button>
        {q.data && <Button onClick={() => save.mutate()} disabled={save.isPending}><Plus className="h-4 w-4" />Record snapshot</Button>}
      </div>
    </header>
    {(q.isPending || loading) && <p role="status" className="text-muted-foreground">Reading pilot measurements…</p>}
    {q.error && <div role="alert" className="border-l-2 border-warning pl-4"><h2 className="font-medium">Pilot dashboard unavailable</h2><p className="text-sm text-muted-foreground">{q.error.message}</p></div>}
    {save.error && <p role="alert" className="text-destructive">{save.error.message}</p>}
    {save.isSuccess && <p role="status" className="text-success">Database snapshot recorded. Run credits were not supplied for this point.</p>}
    {q.data && <>
      <section className="grid gap-6 lg:grid-cols-2" aria-labelledby="connection-heading">
        <div className="space-y-5">
          <div className="flex items-center gap-2"><Radio className="h-5 w-5 text-primary" /><h2 id="connection-heading" className="text-lg font-semibold">Feed connection</h2><span className="ml-auto text-xs text-muted-foreground">This browser</span></div>
          <p role="status" aria-live="polite" className={telemetry.status === "connected" ? "text-3xl font-semibold text-success" : "text-3xl font-semibold text-muted-foreground"}>{statusLabel[telemetry.status]}</p>
          <dl className="grid grid-cols-2 gap-4 text-sm">
            <div><dt className="text-muted-foreground">Last joined</dt><dd className="mt-1 break-words">{time(telemetry.lastJoinedAt)}</dd></div>
            <div><dt className="text-muted-foreground">Last notification</dt><dd className="mt-1 break-words">{time(telemetry.lastEventAt)}</dd></div>
          </dl>
          <p className="text-xs text-muted-foreground">Session only · private staff topic · paused while the feed is hidden or off-screen</p>
        </div>
        <EventStream />
      </section>
      <section className="space-y-4 border-t border-border pt-6" aria-labelledby="recovery-heading">
        <div className="flex items-center gap-2"><Activity className="h-5 w-5 text-info" /><h2 id="recovery-heading" className="text-lg font-semibold">Notification recovery</h2></div>
        <dl className="grid grid-cols-2 gap-x-5 gap-y-5 sm:grid-cols-3 lg:grid-cols-6">
          {[["Notifications", telemetry.notificationsReceived], ["Coalesced", telemetry.notificationsCoalesced], ["Notification refreshes", telemetry.refreshesFromNotification], ["Recovery refreshes", telemetry.refreshesFromReconnect], ["Focus reads", telemetry.refreshesFromFocus], ["Background reads", telemetry.refreshesFromBackground]].map(([label, count]) => <div key={label}><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-2 text-2xl font-semibold tabular-nums">{count}</dd></div>)}
        </dl>
        <p className="text-xs text-muted-foreground">{telemetry.recoveries} transport recoveries · refreshes are coalesced requests; focus counts track fetch starts.</p>
      </section>
      <section className="space-y-4 border-t border-border pt-6" aria-labelledby="activity-heading">
        <div className="flex items-center gap-2"><Database className="h-5 w-5 text-success" /><h2 id="activity-heading" className="text-lg font-semibold">Database activity over time</h2></div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Database metric">
          {(Object.keys(activityConfig) as (keyof typeof activityConfig)[]).map((key) => <Button key={key} size="sm" variant={metric === key ? "secondary" : "outline"} aria-pressed={metric === key} onClick={() => setMetric(key)}>{activityConfig[key].label}</Button>)}
        </div>
        {points.length ? <ChartContainer config={activityConfig} className="h-64 w-full aspect-auto" aria-label="Database activity chart">
          <LineChart accessibilityLayer data={activity} margin={{ left: 8, right: 12, top: 12, bottom: 8 }}>
            <CartesianGrid vertical={false} /><XAxis dataKey="occurredAt" tickFormatter={dateTick} tickMargin={10} />
            <YAxis width={62} tickFormatter={(v: number) => v.toLocaleString("en-GB", { notation: "compact" })} />
            <ChartTooltip content={<ChartTooltipContent labelFormatter={(value) => time(String(value))} />} />
            <Line dataKey={metric} stroke={`var(--color-${metric})`} strokeWidth={2} dot={{ r: 4 }} connectNulls={false} isAnimationActive={false} />
          </LineChart>
        </ChartContainer> : <p className="text-sm text-muted-foreground">No measurement</p>}
        <p className="text-xs text-muted-foreground">Changes between recorded points, not a continuous trace. Connections are point-in-time. Totals include other users, jobs and diagnostics. Feed statement matching is approximate; resets and missing baselines leave gaps.</p>
      </section>
      <section className="space-y-4 border-t border-border pt-6" aria-labelledby="credit-heading">
        <div className="flex flex-wrap items-baseline justify-between gap-2"><h2 id="credit-heading" className="text-lg font-semibold">Run credit usage over time</h2><span className="text-xs text-warning">Recorded windows · not savings</span></div>
        {points.length ? <ChartContainer config={creditConfig} className="h-72 w-full aspect-auto" aria-label="Run credit usage chart">
          <LineChart accessibilityLayer data={credits} margin={{ left: 8, right: 12, top: 12, bottom: 8 }}>
            <CartesianGrid vertical={false} /><XAxis dataKey="occurredAt" tickFormatter={dateTick} tickMargin={10} /><YAxis width={48} />
            <ChartTooltip content={<ChartTooltipContent labelFormatter={(value) => time(String(value))} />} /><ChartLegend content={<ChartLegendContent />} />
            {(Object.keys(creditConfig) as (keyof typeof creditConfig)[]).map((key) => <Line key={key} dataKey={key} stroke={`var(--color-${key})`} strokeWidth={2} dot={{ r: 3 }} connectNulls={false} isAnimationActive={false} />)}
          </LineChart>
        </ChartContainer> : <p className="text-sm text-muted-foreground">No measurement</p>}
        <p className="text-xs text-muted-foreground">Historical points contain requested credits; newer points may contain recorded deductions. Each receipt names its basis. Windows may overlap. Billing measurements arrive separately, not live. Missing meters, including Realtime, are unknown—not zero.</p>
      </section>
      <section className="space-y-4 border-t border-border pt-6" aria-labelledby="receipts-heading">
        <div className="flex flex-wrap justify-between gap-2"><h2 id="receipts-heading" className="text-lg font-semibold">Measurement receipts</h2><p className="text-xs text-muted-foreground">{points.length} most recent points · latest {time(latest?.occurredAt ?? null)}</p></div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs"><caption className="sr-only">Dated database and Run credit measurements with provenance</caption>
            <thead className="border-b border-border text-muted-foreground"><tr>{["Measured at (UTC)", "Source / actor", "Recording window", "Feed reads Δ", "Commits Δ", "Rows fetched / written Δ", "Connections", "Run credits", "Realtime"].map((title) => <th key={title} className="p-3 font-medium">{title}</th>)}</tr></thead>
            <tbody>{points.map((point, i) => <tr key={point.id} className="border-b border-border align-top">
              <td className="p-3 whitespace-nowrap">{time(point.occurredAt)}</td>
              <td className="p-3"><p>{point.source}</p><p className="text-muted-foreground break-all">{point.source === "pilot-doc-backfill" ? "Historical receipt · actor not recorded" : point.recordedBy}</p></td>
              <td className="p-3 min-w-48"><p>{point.window.label}</p><p className="text-muted-foreground">{time(point.window.start)} — {time(point.window.end)}</p></td>
              <td className="p-3">{number(activity[i]?.feedReadsDelta)}</td><td className="p-3">{number(activity[i]?.commitsDelta)}</td>
              <td className="p-3">{number(activity[i]?.rowsReadDelta)} / {number(activity[i]?.rowsWrittenDelta)}</td>
              <td className="p-3">{number(activity[i]?.activeConnections)}</td>
              <td className="p-3">{number(point.runCredits?.total)}<p className="text-muted-foreground">{point.runCredits?.note}</p></td><td className="p-3">{number(point.runCredits?.realtime)}</td>
            </tr>)}</tbody>
          </table>
        </div>
      </section>
    </>}
  </main>;
}
