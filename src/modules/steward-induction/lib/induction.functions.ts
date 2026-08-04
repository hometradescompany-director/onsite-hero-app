// Steward Indoctrination — server functions.
// All writes emit steward events and respect RLS.

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { adminEmitEvents } from "@/modules/steward/lib/admin-emit";
import type {
  CandidateView,
  StewardObservationKindRow,
  StewardObservationRow,
  StewardOathVersionRow,
  StewardStandingRow,
  StewardStandingValue,
  StewardThresholdRow,
} from "../types";
import { computeReadiness, DEFAULT_OATH_TEXT, DEFAULT_MEDIA_LINK } from "./readiness";

function required<T>(v: T | null | undefined, name: string): T {
  if (v === null || v === undefined || v === "") throw new Error(`${name} is required`);
  return v as T;
}

function isAdmin(context: { supabase: any; userId: string }) {
  return context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
}

function isOwner(context: { supabase: any; userId: string }) {
  return context.supabase.rpc("has_role", { _user_id: context.userId, _role: "owner" });
}

async function requireAdmin(context: { supabase: any; userId: string }) {
  const [{ data: admin }, { data: owner }] = await Promise.all([isAdmin(context), isOwner(context)]);
  if (!admin && !owner) throw new Error("Admin or owner required");
}

// ---------------------------------------------------------------- oath versions

export const listOathVersions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("steward_oath_versions")
      .select("*")
      .order("version", { ascending: false });
    if (error) throw new Error(error.message);
    return (data ?? []) as StewardOathVersionRow[];
  });

export const getActiveOathVersion = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("steward_oath_versions")
      .select("*")
      .eq("is_active", true)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (data) return data as StewardOathVersionRow;
    return {
      id: "",
      version: 1,
      title: "If—",
      oath_text: DEFAULT_OATH_TEXT,
      media_link: DEFAULT_MEDIA_LINK,
      is_active: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    } satisfies StewardOathVersionRow;
  });

export const upsertOathVersion = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { version?: number; title: string; oath_text: string; media_link?: string | null; is_active?: boolean }) => ({
    version: i.version ?? 1,
    title: required(i.title, "title"),
    oath_text: required(i.oath_text, "oath_text"),
    media_link: i.media_link ?? null,
    is_active: i.is_active ?? true,
  }))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    const { data: row, error } = await context.supabase
      .from("steward_oath_versions")
      .upsert(
        { version: data.version, title: data.title, oath_text: data.oath_text, media_link: data.media_link, is_active: data.is_active },
        { onConflict: "version" },
      )
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return row as StewardOathVersionRow;
  });

// ---------------------------------------------------------------- observation kinds

export const listObservationKinds = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.from("steward_observation_kinds").select("*").order("event_name");
    if (error) throw new Error(error.message);
    return (data ?? []) as StewardObservationKindRow[];
  });

export const upsertObservationKind = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { event_name: string; description?: string | null; weight: number; window_days?: number | null; is_active?: boolean }) => ({
    event_name: required(i.event_name, "event_name"),
    description: i.description ?? null,
    weight: typeof i.weight === "number" ? i.weight : 1,
    window_days: i.window_days ?? null,
    is_active: i.is_active ?? true,
  }))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    const { data: row, error } = await context.supabase
      .from("steward_observation_kinds")
      .upsert(
        { event_name: data.event_name, description: data.description, weight: data.weight, window_days: data.window_days, is_active: data.is_active },
        { onConflict: "event_name" },
      )
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return row as StewardObservationKindRow;
  });

// ---------------------------------------------------------------- thresholds

export const listThresholds = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.from("steward_thresholds").select("*").order("min_score");
    if (error) throw new Error(error.message);
    return (data ?? []) as StewardThresholdRow[];
  });

export const upsertThreshold = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { standing: StewardStandingValue; min_score: number; description?: string | null; is_active?: boolean }) => ({
    standing: required(i.standing, "standing"),
    min_score: typeof i.min_score === "number" ? i.min_score : 0,
    description: i.description ?? null,
    is_active: i.is_active ?? true,
  }))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    const { data: row, error } = await context.supabase
      .from("steward_thresholds")
      .upsert(
        { standing: data.standing, min_score: data.min_score, description: data.description, is_active: data.is_active },
        { onConflict: "standing" },
      )
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return row as StewardThresholdRow;
  });

// ---------------------------------------------------------------- readiness & candidates

async function fetchReadinessInputs(supabase: any, userId: string) {
  const [{ data: observations }, { data: kinds }, { data: thresholds }] = await Promise.all([
    supabase.from("steward_observations").select("event_name, score_value, occurred_at").eq("user_id", userId),
    supabase.from("steward_observation_kinds").select("event_name, weight, window_days").eq("is_active", true),
    supabase.from("steward_thresholds").select("standing, min_score").eq("is_active", true),
  ]);

  const kindMap: Record<string, { weight: number; window_days: number | null }> = {};
  for (const k of kinds ?? []) kindMap[k.event_name] = { weight: k.weight, window_days: k.window_days };

  const thresholdMap: Record<string, { min_score: number }> = {};
  for (const t of thresholds ?? []) thresholdMap[t.standing] = { min_score: t.min_score };

  return { observations: observations ?? [], kinds: kindMap, thresholds: thresholdMap };
}

export const computeReadinessForUser = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { user_id?: string }) => ({ user_id: i.user_id ?? null }))
  .handler(async ({ data, context }) => {
    const uid = data.user_id ?? context.userId;
    const inputs = await fetchReadinessInputs(context.supabase, uid);
    return computeReadiness(inputs);
  });

export const suggestCandidates = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdmin(context);

    const [{ data: users }, { data: kinds }, { data: thresholds }] = await Promise.all([
      context.supabase.from("profiles").select("id, full_name, avatar_url"),
      context.supabase.from("steward_observation_kinds").select("event_name, weight, window_days").eq("is_active", true),
      context.supabase.from("steward_thresholds").select("standing, min_score").eq("is_active", true),
    ]);

    const kindMap: Record<string, { weight: number; window_days: number | null }> = {};
    for (const k of kinds ?? []) kindMap[k.event_name] = { weight: k.weight, window_days: k.window_days };

    const thresholdMap: Record<string, { min_score: number }> = {};
    for (const t of thresholds ?? []) thresholdMap[t.standing] = { min_score: t.min_score };

    const candidates: CandidateView[] = [];

    for (const user of users ?? []) {
      const { data: observations } = await context.supabase
        .from("steward_observations")
        .select("event_name, score_value, occurred_at")
        .eq("user_id", user.id);

      const result = computeReadiness({
        observations: observations ?? [],
        kinds: kindMap,
        thresholds: thresholdMap,
      });

      if (result.recommendation === "candidate" || result.recommendation === "ready") {
        const { data: authUser } = await context.supabase.auth.admin.getUserById(user.id);
        const last = (observations ?? []).sort(
          (a, b) => new Date(b.occurred_at).getTime() - new Date(a.occurred_at).getTime(),
        )[0];
        candidates.push({
          user_id: user.id,
          full_name: user.full_name,
          email: authUser?.user?.email ?? null,
          avatar_url: user.avatar_url,
          score: result.score,
          recommendation: result.recommendation,
          observation_count: (observations ?? []).length,
          last_observation_at: last?.occurred_at ?? null,
        });
      }
    }

    candidates.sort((a, b) => b.score - a.score);
    return candidates;
  });

// ---------------------------------------------------------------- induction actions

export const recordOathAcknowledgement = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { user_id: string; oath_version_id: string }) => ({
    user_id: required(i.user_id, "user_id"),
    oath_version_id: required(i.oath_version_id, "oath_version_id"),
  }))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);

    const { data: existing } = await context.supabase
      .from("steward_standing")
      .select("id, standing")
      .eq("user_id", data.user_id)
      .maybeSingle();

    const now = new Date().toISOString();
    const base = {
      user_id: data.user_id,
      oath_version_id: data.oath_version_id,
      oath_acknowledged_at: now,
    };

    if (existing) {
      const { error } = await context.supabase
        .from("steward_standing")
        .update({ ...base, standing: existing.standing === "renounced" ? "aspirant" : existing.standing })
        .eq("id", existing.id);
      if (error) throw new Error(error.message);
    } else {
      const { error } = await context.supabase.from("steward_standing").insert({ ...base, standing: "aspirant", score: 0 });
      if (error) throw new Error(error.message);
    }

    await adminEmitEvents(
      [
        {
          name: "steward.induction.oath_acknowledged",
          pillar: "steward",
          cellKind: "steward_standing",
          cellId: data.user_id,
          payload: { oath_version_id: data.oath_version_id },
        },
      ],
      { actorUserId: context.userId },
    );

    return { ok: true };
  });

export const grantStewardStanding = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { user_id: string; standing?: StewardStandingValue; reason?: string }) => ({
    user_id: required(i.user_id, "user_id"),
    standing: i.standing ?? "steward",
    reason: i.reason ?? null,
  }))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);

    const { data: existing } = await context.supabase
      .from("steward_standing")
      .select("id, score")
      .eq("user_id", data.user_id)
      .maybeSingle();

    const inputs = await fetchReadinessInputs(context.supabase, data.user_id);
    const readiness = computeReadiness(inputs);

    const now = new Date().toISOString();
    const base = {
      user_id: data.user_id,
      standing: data.standing,
      score: readiness.score,
      inducted_at: now,
      inducted_by: context.userId,
      revoked_at: null as string | null,
      revoked_by: null as string | null,
      reason: data.reason,
    };

    if (existing) {
      const { error } = await context.supabase.from("steward_standing").update(base).eq("id", existing.id);
      if (error) throw new Error(error.message);
    } else {
      const { error } = await context.supabase.from("steward_standing").insert(base);
      if (error) throw new Error(error.message);
    }

    await adminEmitEvents(
      [
        {
          name: "steward.induction.granted",
          pillar: "steward",
          cellKind: "steward_standing",
          cellId: data.user_id,
          payload: { standing: data.standing, reason: data.reason, score: readiness.score },
        },
      ],
      { actorUserId: context.userId },
    );

    return { ok: true, score: readiness.score };
  });

export const revokeStewardStanding = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { user_id: string; reason?: string }) => ({
    user_id: required(i.user_id, "user_id"),
    reason: i.reason ?? null,
  }))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);

    const { data: existing } = await context.supabase
      .from("steward_standing")
      .select("id")
      .eq("user_id", data.user_id)
      .maybeSingle();

    const now = new Date().toISOString();

    if (existing) {
      const { error } = await context.supabase
        .from("steward_standing")
        .update({ standing: "renounced", revoked_at: now, revoked_by: context.userId, reason: data.reason })
        .eq("id", existing.id);
      if (error) throw new Error(error.message);
    } else {
      const { error } = await context.supabase
        .from("steward_standing")
        .insert({ user_id: data.user_id, standing: "renounced", score: 0, reason: data.reason });
      if (error) throw new Error(error.message);
    }

    await adminEmitEvents(
      [
        {
          name: "steward.induction.revoked",
          pillar: "steward",
          cellKind: "steward_standing",
          cellId: data.user_id,
          payload: { reason: data.reason },
        },
      ],
      { actorUserId: context.userId },
    );

    return { ok: true };
  });

// ---------------------------------------------------------------- roster

export const listStewardStandings = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdmin(context);

    const { data, error } = await context.supabase
      .from("steward_standing")
      .select("*, profiles!steward_standing_user_id_fkey(full_name, avatar_url)")
      .order("inducted_at", { ascending: false });
    if (error) throw new Error(error.message);

    const rows = (data ?? []) as unknown as Array<
      StewardStandingRow & { profiles: { full_name: string | null; avatar_url: string | null } | null }
    >;

    const result = rows.map((r) => ({
      user_id: r.user_id,
      full_name: r.profiles?.full_name ?? null,
      avatar_url: r.profiles?.avatar_url ?? null,
      standing: r.standing,
      score: r.score,
      inducted_at: r.inducted_at,
      inducted_by: r.inducted_by,
      revoked_at: r.revoked_at,
      reason: r.reason,
    }));

    return result;
  });

export const getMyStewardStanding = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("steward_standing")
      .select("*")
      .eq("user_id", context.userId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return (data ?? null) as StewardStandingRow | null;
  });
