// Thin server-function wrappers for the scheduled GitHub re-observation.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { clampInterval } from "./github-watch";

export interface WatchAlertView {
  id: string;
  raisedAt: string;
  kind: string;
  severity: string;
  title: string;
  detail: string;
  previousValue: string | null;
  currentValue: string | null;
  acknowledgedAt: string | null;
}

export interface WatchObservationView {
  id: string;
  observedAt: string;
  trigger: string;
  status: string;
  changed: boolean;
}

export interface WatchStateView {
  focusAccount: string;
  exists: boolean;
  enabled: boolean;
  intervalMinutes: number;
  lastRunAt: string | null;
  lastRunStatus: string | null;
  nextRunAt: string | null;
  alerts: WatchAlertView[];
  observations: WatchObservationView[];
  unacknowledgedCount: number;
}

function focusOf(input: unknown): string {
  const focus = (input as { focusAccount?: unknown } | undefined)?.focusAccount;
  return typeof focus === "string" && focus.trim()
    ? focus.trim().slice(0, 120)
    : "hometradescompany-director";
}

type WatchContext = { userId: string; supabase: { rpc: (fn: string, args: Record<string, unknown>) => PromiseLike<{ data: unknown; error: unknown }> } };

/** Admin/owner, or the user who created the schedule. Errors deny. */
async function canAccessWatch(context: WatchContext, createdBy: string | null | undefined): Promise<boolean> {
  if (createdBy != null && createdBy === context.userId) return true;
  const [admin, owner] = await Promise.all([
    context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" }),
    context.supabase.rpc("has_role", { _user_id: context.userId, _role: "owner" }),
  ]);
  return (!admin.error && admin.data === true) || (!owner.error && owner.data === true);
}

const FORBIDDEN = "Forbidden — only an admin or the schedule owner can manage this watch.";

export const getGithubWatchState = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => ({ focusAccount: focusOf(input) }))
  .handler(async ({ data, context }): Promise<WatchStateView> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: schedule } = await supabaseAdmin
      .from("github_watch_schedules")
      .select("*")
      .eq("focus_account", data.focusAccount)
      .maybeSingle();
    if (!(await canAccessWatch(context as WatchContext, schedule?.created_by ?? null))) throw new Error(FORBIDDEN);

    if (!schedule) {
      return {
        focusAccount: data.focusAccount,
        exists: false,
        enabled: false,
        intervalMinutes: 360,
        lastRunAt: null,
        lastRunStatus: null,
        nextRunAt: null,
        alerts: [],
        observations: [],
        unacknowledgedCount: 0,
      };
    }

    const [{ data: alerts }, { data: observations }] = await Promise.all([
      supabaseAdmin
        .from("github_watch_alerts")
        .select("*")
        .eq("schedule_id", schedule.id)
        .order("raised_at", { ascending: false })
        .limit(25),
      supabaseAdmin
        .from("github_watch_observations")
        .select("id, observed_at, trigger, status, changed")
        .eq("schedule_id", schedule.id)
        .order("observed_at", { ascending: false })
        .limit(12),
    ]);

    const alertRows = (alerts ?? []) as any[];
    return {
      focusAccount: schedule.focus_account,
      exists: true,
      enabled: schedule.enabled,
      intervalMinutes: schedule.interval_minutes,
      lastRunAt: schedule.last_run_at,
      lastRunStatus: schedule.last_run_status,
      nextRunAt: schedule.last_run_at
        ? new Date(
            new Date(schedule.last_run_at).getTime() + schedule.interval_minutes * 60_000,
          ).toISOString()
        : null,
      alerts: alertRows.map((a) => ({
        id: a.id,
        raisedAt: a.raised_at,
        kind: a.kind,
        severity: a.severity,
        title: a.title,
        detail: a.detail,
        previousValue: a.previous_value,
        currentValue: a.current_value,
        acknowledgedAt: a.acknowledged_at,
      })),
      observations: ((observations ?? []) as any[]).map((o) => ({
        id: o.id,
        observedAt: o.observed_at,
        trigger: o.trigger,
        status: o.status,
        changed: o.changed,
      })),
      unacknowledgedCount: alertRows.filter((a) => !a.acknowledged_at).length,
    };
  });

export const saveGithubWatch = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { focusAccount?: string; enabled?: boolean; intervalMinutes?: number }) => ({
    focusAccount: focusOf(input),
    enabled: input?.enabled !== false,
    intervalMinutes: clampInterval(input?.intervalMinutes),
  }))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: existing } = await supabaseAdmin
      .from("github_watch_schedules")
      .select("created_by")
      .eq("focus_account", data.focusAccount)
      .maybeSingle();
    // A new schedule needs admin/owner; an existing one its creator or an admin/owner.
    if (!(await canAccessWatch(context as WatchContext, existing?.created_by ?? null))) throw new Error(FORBIDDEN);
    const { error } = await supabaseAdmin.from("github_watch_schedules").upsert(
      {
        focus_account: data.focusAccount,
        enabled: data.enabled,
        interval_minutes: data.intervalMinutes,
        created_by: existing?.created_by ?? (context as { userId?: string }).userId ?? null,
      },
      { onConflict: "focus_account" },
    );
    if (error) throw new Error(`Could not save the watch: ${error.message}`);
    return { ok: true as const, ...data };
  });

export const runGithubWatchNow = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => ({ focusAccount: focusOf(input) }))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { runWatchForSchedule } = await import("./github-watch.server");
    const { data: schedule } = await supabaseAdmin
      .from("github_watch_schedules")
      .select("*")
      .eq("focus_account", data.focusAccount)
      .maybeSingle();
    if (!schedule) throw new Error("No watch is configured for this account yet.");

    const isScheduleOwner = schedule.created_by != null && schedule.created_by === context.userId;
    if (!isScheduleOwner) {
      const [{ data: isAdmin }, { data: isOwner }] = await Promise.all([
        context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" }),
        context.supabase.rpc("has_role", { _user_id: context.userId, _role: "owner" }),
      ]);
      if (isAdmin !== true && isOwner !== true) {
        throw new Error("Forbidden — only an admin or the schedule owner can run this watch.");
      }
    }
    const outcome = await runWatchForSchedule(supabaseAdmin, schedule as any, "manual");
    return {
      status: outcome.status,
      changed: outcome.changed,
      changeCount: outcome.changes.length,
      observedAt: outcome.observedAt,
    };
  });

export const acknowledgeGithubWatchAlerts = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { alertIds?: string[]; focusAccount?: string }) => ({
    focusAccount: focusOf(input),
    alertIds: Array.isArray(input?.alertIds)
      ? input.alertIds.filter((id) => typeof id === "string").slice(0, 200)
      : [],
  }))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: schedule } = await supabaseAdmin
      .from("github_watch_schedules")
      .select("id, created_by")
      .eq("focus_account", data.focusAccount)
      .maybeSingle();
    if (!schedule) return { acknowledged: 0 };
    if (!(await canAccessWatch(context as WatchContext, schedule.created_by))) throw new Error(FORBIDDEN);
    let query = supabaseAdmin
      .from("github_watch_alerts")
      .update({
        acknowledged_at: new Date().toISOString(),
        acknowledged_by: (context as { userId?: string }).userId ?? null,
      })
      .is("acknowledged_at", null)
      .eq("schedule_id", schedule.id);
    if (data.alertIds.length > 0) query = query.in("id", data.alertIds);

    const { data: rows, error } = await query.select("id");
    if (error) throw new Error(`Could not acknowledge: ${error.message}`);
    return { acknowledged: (rows ?? []).length };
  });
