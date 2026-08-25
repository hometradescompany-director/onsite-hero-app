// Diamond — live run stream.
//
// Subscribes to the rows a run writes while it is still in flight: probe
// results, refusals, findings and the run's own progress counters. Every
// arrival is kept in order so the console shows what happened, not just the
// final state.
import { useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type StreamKind = "result" | "refusal" | "finding" | "run";

export interface StreamedEvent {
  id: string;
  kind: StreamKind;
  at: string;
  label: string;
  detail: string;
  tone: "pass" | "fail" | "refused" | "neutral";
}

export interface RunProgress {
  status: string | null;
  planned: number | null;
  completed: number | null;
  requests: number | null;
}

interface Options {
  /** Watch a single run. Omit to watch every run (console-wide activity). */
  runId?: string;
  /** Query keys to invalidate whenever something arrives. */
  invalidate?: unknown[][];
  enabled?: boolean;
}

const tag = (v: unknown) => (typeof v === "string" ? v : JSON.stringify(v ?? ""));

export function useDiamondRunStream({ runId, invalidate = [], enabled = true }: Options) {
  const qc = useQueryClient();
  const [events, setEvents] = useState<StreamedEvent[]>([]);
  const [progress, setProgress] = useState<RunProgress | null>(null);
  const [live, setLive] = useState(false);
  const invalidateRef = useRef(invalidate);
  invalidateRef.current = invalidate;

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;

    const push = (e: StreamedEvent) => {
      if (cancelled) return;
      setEvents((prev) => [e, ...prev].slice(0, 120));
      for (const key of invalidateRef.current) void qc.invalidateQueries({ queryKey: key });
    };

    const filter = runId ? `run_id=eq.${runId}` : undefined;
    const channel = supabase.channel(runId ? `diamond-run-${runId}` : "diamond-activity");

    channel.on(
      "postgres_changes",
      { event: "INSERT", schema: "public", table: "diamond_probe_results", ...(filter ? { filter } : {}) },
      (payload) => {
        const r = payload.new as Record<string, unknown>;
        push({
          id: tag(r["id"]) || `${Date.now()}`,
          kind: "result",
          at: tag(r["created_at"]) || new Date().toISOString(),
          label: tag(r["probe_id"]),
          detail: tag(r["observation"]),
          tone: r["outcome"] === "pass" ? "pass" : r["outcome"] === "fail" ? "fail" : r["outcome"] === "refused" ? "refused" : "neutral",
        });
      },
    );

    channel.on(
      "postgres_changes",
      { event: "INSERT", schema: "public", table: "diamond_refusals", ...(filter ? { filter } : {}) },
      (payload) => {
        const r = payload.new as Record<string, unknown>;
        push({
          id: tag(r["id"]) || `${Date.now()}`,
          kind: "refusal",
          at: tag(r["created_at"]) || new Date().toISOString(),
          label: `refused · ${tag(r["intent"])}`,
          detail: tag(r["reason"]),
          tone: "refused",
        });
      },
    );

    channel.on(
      "postgres_changes",
      { event: "INSERT", schema: "public", table: "diamond_findings", ...(filter ? { filter } : {}) },
      (payload) => {
        const r = payload.new as Record<string, unknown>;
        push({
          id: tag(r["id"]) || `${Date.now()}`,
          kind: "finding",
          at: tag(r["created_at"]) || new Date().toISOString(),
          label: `finding · ${tag(r["probe_id"])}`,
          detail: `${tag(r["severity"])} · ${tag(r["standing"])}`,
          tone: "fail",
        });
      },
    );

    channel.on(
      "postgres_changes",
      { event: "*", schema: "public", table: "diamond_runs", ...(runId ? { filter: `id=eq.${runId}` } : {}) },
      (payload) => {
        const r = (payload.new ?? {}) as Record<string, unknown>;
        if (runId || payload.eventType === "INSERT") {
          setProgress({
            status: (r["status"] as string) ?? null,
            planned: (r["probes_planned"] as number) ?? null,
            completed: (r["probes_completed"] as number) ?? null,
            requests: (r["requests_issued"] as number) ?? null,
          });
        }
        push({
          id: `${tag(r["id"])}-${tag(r["status"])}-${tag(r["probes_completed"])}`,
          kind: "run",
          at: tag(r["finished_at"]) || tag(r["started_at"]) || new Date().toISOString(),
          label: `run · ${tag(r["status"])}`,
          detail:
            r["probes_planned"] != null
              ? `${tag(r["probes_completed"])}/${tag(r["probes_planned"])} probes settled`
              : "run state changed",
          tone: r["status"] === "aborted" ? "refused" : "neutral",
        });
      },
    );

    channel.subscribe((status) => {
      if (!cancelled) setLive(status === "SUBSCRIBED");
    });

    return () => {
      cancelled = true;
      setLive(false);
      void supabase.removeChannel(channel);
    };
  }, [runId, enabled, qc]);

  const percent = useMemo(() => {
    if (!progress?.planned || !progress.completed) return progress?.status === "complete" ? 100 : 0;
    return Math.min(100, Math.round((progress.completed / progress.planned) * 100));
  }, [progress]);

  return { events, progress, percent, live, clear: () => setEvents([]) };
}
