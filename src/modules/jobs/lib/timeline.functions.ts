// Job Timeline — cross-job virtualized event timeline.
// Sources: system_events (cell_kind='job'|'quote'|'invoice'|'photo'|'communication').
// No new tables. Read-only. Displays event name mapping to a semantic tone.

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type JobTimelineTone = "default" | "success" | "warning" | "danger" | "info";

export type TimelineJson =
  | string | number | boolean | null
  | TimelineJson[]
  | { [k: string]: TimelineJson };

export interface JobTimelineEntry {
  id: string;
  at: string;                 // ISO
  name: string;               // event.name
  pillar: string;
  cell_kind: string | null;
  cell_id: string | null;
  job_id: string | null;      // resolved
  job_title: string | null;
  tone: JobTimelineTone;
  label: string;
  detail: string | null;
  payload: { [k: string]: TimelineJson };
}

const NAME_TO_TONE: Array<[RegExp, JobTimelineTone]> = [
  [/completed|paid|accepted/i, "success"],
  [/error|failed|declined|overdue|critical|warning\.critical/i, "danger"],
  [/warning|stale|missing|risk/i, "warning"],
  [/invoice|quote|payment/i, "info"],
];

function toneFor(name: string): JobTimelineTone {
  for (const [rx, t] of NAME_TO_TONE) if (rx.test(name)) return t;
  return "default";
}

function labelFor(name: string): string {
  return name.replace(/[._]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export const listJobTimeline = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { job_id?: string; limit?: number; since_days?: number } | undefined) => ({
    job_id: d?.job_id ?? null,
    limit: Math.min(Math.max(d?.limit ?? 300, 1), 1000),
    since_days: Math.min(Math.max(d?.since_days ?? 90, 1), 365),
  }))
  .handler(async ({ data, context }) => {
    const sb = context.supabase as any;
    const since = new Date(Date.now() - data.since_days * 86400_000).toISOString();

    let q = sb.from("system_events")
      .select("id,name,pillar,cell_kind,cell_id,payload,occurred_at")
      .gte("occurred_at", since)
      .order("occurred_at", { ascending: false })
      .limit(data.limit);

    if (data.job_id) {
      // Job-scoped: direct job events or events whose payload references this job.
      q = q.eq("cell_kind", "job").eq("cell_id", data.job_id);
    } else {
      // Cross-job: everything that plausibly touches jobs.
      q = q.in("cell_kind", ["job", "quote", "invoice", "photo", "communication"]);
    }

    const { data: rows, error } = await q;
    if (error) throw error;

    const events = (rows ?? []) as any[];
    // Resolve job titles for job-cell events.
    const jobIds = Array.from(new Set(
      events.filter((e) => e.cell_kind === "job" && e.cell_id).map((e) => e.cell_id as string),
    ));
    const jobs = new Map<string, string>();
    if (jobIds.length) {
      const { data: js } = await sb.from("jobs").select("id,title").in("id", jobIds);
      for (const j of js ?? []) jobs.set(j.id, j.title);
    }

    const out: JobTimelineEntry[] = events.map((e) => {
      const isJob = e.cell_kind === "job";
      const jobId = isJob ? (e.cell_id as string | null) : null;
      const payload = (e.payload ?? {}) as { [k: string]: TimelineJson };
      let detail: string | null = null;
      if (typeof payload.amount === "number") detail = `$${(payload.amount as number).toFixed(2)}`;
      else if (typeof payload.status === "string") detail = String(payload.status);
      else if (typeof payload.to === "string") detail = `→ ${String(payload.to)}`;
      return {
        id: e.id,
        at: e.occurred_at,
        name: e.name,
        pillar: e.pillar,
        cell_kind: e.cell_kind,
        cell_id: e.cell_id,
        job_id: jobId,
        job_title: jobId ? jobs.get(jobId) ?? null : null,
        tone: toneFor(e.name),
        label: labelFor(e.name),
        detail,
        payload,
      };
    });

    return { entries: out };
  });
