import { pageHead } from "@/lib/site";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { PageHeader } from "@/components/PageHeader";
import {
  getIntelligenceSnapshot,
  PillarKpiGrid,
  EventFeed,
  TopEventNames,
} from "@/modules/intelligence";
import { emitSystemEvent } from "@/modules/steward";
import { Activity, Zap } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/_app/more/intelligence")({
  head: () => pageHead("Intelligence", "Read-side summaries and signals drawn from recorded Atlas events."),
  component: IntelligencePage,
});

function IntelligencePage() {
  const fetchSnapshot = useServerFn(getIntelligenceSnapshot);
  const emit = useServerFn(emitSystemEvent);

  const { data, isLoading, error, refetch, isRefetching } = useQuery({
    queryKey: ["intelligence-snapshot"],
    queryFn: () => fetchSnapshot(),
    staleTime: 30_000,
  });

  const handleTestEmit = async () => {
    try {
      await emit({
        data: {
          name: "system.boot",
          pillar: "steward",
          payload: { source: "intelligence.test-button" },
        },
      });
      toast.success("Test event emitted");
      refetch();
    } catch (e) {
      toast.error((e as Error).message ?? "Emit failed");
    }
  };

  return (
    <div className="pb-10">
      <PageHeader
        title="Intelligence"
        subtitle="Observes Operations · Comms · Strategy"
        back="/more"
      />

      <div className="px-4 pt-4 space-y-4">
        {error ? (
          <div className="surface rounded-2xl border border-destructive/40 bg-destructive/5 p-4 text-sm">
            <p className="font-semibold text-destructive">
              Couldn't load intelligence snapshot
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              {(error as Error).message}
            </p>
          </div>
        ) : null}

        {isLoading || !data ? (
          <div className="grid grid-cols-2 gap-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <div
                key={i}
                className="h-24 rounded-2xl border border-border bg-muted/40 animate-pulse"
              />
            ))}
          </div>
        ) : (
          <>
            <section className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-[11px] uppercase tracking-[0.18em] font-semibold">
                  Pulse · last 7 days
                </p>
                <button
                  onClick={() => refetch()}
                  disabled={isRefetching}
                  className="text-[10px] uppercase tracking-wider text-muted-foreground hover:text-foreground"
                >
                  {isRefetching ? "Refreshing…" : "Refresh"}
                </button>
              </div>
              <PillarKpiGrid pillars={data.pillars} />
            </section>

            <section className="grid grid-cols-3 gap-2">
              <Totals label="7d" value={data.totals.eventsLast7d} />
              <Totals label="30d" value={data.totals.eventsLast30d} />
              <Totals label="All time" value={data.totals.eventsAllTime} />
            </section>

            <TopEventNames items={data.topEventNames} />

            <section className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-[11px] uppercase tracking-[0.18em] font-semibold flex items-center gap-1.5">
                  <Activity className="h-3 w-3" />
                  Activity feed
                </p>
                <button
                  onClick={handleTestEmit}
                  className="flex items-center gap-1 text-[10px] uppercase tracking-wider px-2 py-1 rounded-full border border-border hover:bg-muted"
                >
                  <Zap className="h-3 w-3" />
                  Emit test event
                </button>
              </div>
              <EventFeed events={data.recentEvents} />
            </section>

            <p className="text-[10px] text-muted-foreground text-center pt-2">
              Snapshot generated {new Date(data.generatedAt).toLocaleTimeString()}.
              Intelligence owns no primary data — it derives everything from{" "}
              <code className="font-mono">system_events</code> and operational tables.
            </p>
          </>
        )}
      </div>
    </div>
  );
}

function Totals({ label, value }: { label: string; value: number }) {
  return (
    <div className="surface rounded-2xl border border-border p-3 text-center">
      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <p className="text-xl font-bold tabular-nums">{value}</p>
    </div>
  );
}
