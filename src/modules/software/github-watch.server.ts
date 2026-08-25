// Software Hub — server side of the scheduled GitHub re-observation.
//
// Runs the same read-only inspection the human-driven page runs, stores the
// fingerprint, and raises alerts when app auth or repository selection moves.

import { inspectGithubInstallations } from "./github-inspect.server";
import {
  diffFingerprints,
  fingerprintReport,
  isDue,
  type WatchChange,
  type WatchFingerprint,
} from "./github-watch";

export const WATCH_SCHEDULES_TABLE = "github_watch_schedules";
export const WATCH_OBSERVATIONS_TABLE = "github_watch_observations";
export const WATCH_ALERTS_TABLE = "github_watch_alerts";

export interface ScheduleRow {
  id: string;
  focus_account: string;
  enabled: boolean;
  interval_minutes: number;
  created_by: string | null;
  created_at: string;
  last_run_at: string | null;
  last_run_status: string | null;
  last_fingerprint: WatchFingerprint | null;
}

export interface AlertRow {
  id: string;
  schedule_id: string;
  raised_at: string;
  kind: string;
  severity: string;
  title: string;
  detail: string;
  previous_value: string | null;
  current_value: string | null;
  acknowledged_at: string | null;
}

export interface RunOutcome {
  focusAccount: string;
  scheduleId: string;
  status: string;
  changed: boolean;
  changes: WatchChange[];
  observedAt: string;
}

/** Re-observe one schedule and record what moved. Never mutates GitHub. */
export async function runWatchForSchedule(
  admin: any,
  schedule: ScheduleRow,
  trigger: "schedule" | "manual",
): Promise<RunOutcome> {
  const report = await inspectGithubInstallations(schedule.focus_account);
  const fingerprint = fingerprintReport(report);
  const changes = diffFingerprints(schedule.last_fingerprint ?? null, fingerprint);

  const { data: observation } = await admin
    .from(WATCH_OBSERVATIONS_TABLE)
    .insert({
      schedule_id: schedule.id,
      trigger,
      status: report.status,
      fingerprint: fingerprint as unknown as Record<string, unknown>,
      changed: changes.length > 0,
      observed_at: report.observedAt,
    })
    .select("id")
    .maybeSingle();

  if (changes.length > 0) {
    await admin.from(WATCH_ALERTS_TABLE).insert(
      changes.map((c) => ({
        schedule_id: schedule.id,
        observation_id: observation?.id ?? null,
        kind: c.kind,
        severity: c.severity,
        title: c.title,
        detail: c.detail,
        previous_value: c.previousValue,
        current_value: c.currentValue,
      })),
    );
  }

  await admin
    .from(WATCH_SCHEDULES_TABLE)
    .update({
      last_run_at: report.observedAt,
      last_run_status: report.status,
      last_fingerprint: fingerprint as unknown as Record<string, unknown>,
    })
    .eq("id", schedule.id);

  return {
    focusAccount: schedule.focus_account,
    scheduleId: schedule.id,
    status: report.status,
    changed: changes.length > 0,
    changes,
    observedAt: report.observedAt,
  };
}

/** Run every schedule whose interval has elapsed. Called by the cron route. */
export async function runDueWatches(admin: any): Promise<RunOutcome[]> {
  const { data, error } = await admin
    .from(WATCH_SCHEDULES_TABLE)
    .select("*")
    .eq("enabled", true);
  if (error) throw new Error(`Could not read watch schedules: ${error.message}`);

  const due = ((data ?? []) as ScheduleRow[]).filter((s) => isDue(s));
  const out: RunOutcome[] = [];
  for (const schedule of due) {
    try {
      out.push(await runWatchForSchedule(admin, schedule, "schedule"));
    } catch (e) {
      await admin
        .from(WATCH_SCHEDULES_TABLE)
        .update({ last_run_at: new Date().toISOString(), last_run_status: "error" })
        .eq("id", schedule.id);
      out.push({
        focusAccount: schedule.focus_account,
        scheduleId: schedule.id,
        status: "error",
        changed: false,
        changes: [],
        observedAt: new Date().toISOString(),
      });
      console.error("github watch failed", schedule.focus_account, (e as Error).message);
    }
  }
  return out;
}
