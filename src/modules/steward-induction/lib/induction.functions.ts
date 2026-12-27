// Steward Indoctrination — server functions.
// All writes emit steward events and respect RLS.

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { adminEmitEvents } from "@/modules/steward/lib/admin-emit";
import type {
  CandidateEvaluation,
  CandidateView,
  CriterionEvaluation,
  EvaluableUser,
  StewardObservationKindRow,
  StewardObservationRow,
  StewardOathVersionRow,
  StewardStandingRow,
  StewardStandingValue,
  StewardThresholdRow,
  ThresholdEvaluation,
  EvidenceTimelineEntry,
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
  .handler(async () => {
    // Every signed-in candidate must read the one active oath; the table itself
    // is admin/owner-only, so only the active row is returned server-side.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await (supabaseAdmin as any)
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
    // Scoring weights decide readiness, so only the owner may change them.
    const { data: owner, error: ownerError } = await isOwner(context);
    if (ownerError || owner !== true) throw new Error("Owner required to change scoring rules");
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
    // The readiness bar decides standing, so only the owner may move it.
    const { data: owner, error: ownerError } = await isOwner(context);
    if (ownerError || owner !== true) throw new Error("Owner required to change readiness thresholds");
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

// Steward reference tables are readable only by admin/owner through RLS
// (interim legacy rule, see docs/architecture/authority-capability-inspection-2026-10-05.md).
// Readiness needs only the active scoring columns, so they are read server-side
// with a narrow projection; the full tables are never returned to callers.
async function referenceReader() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
}

async function fetchReadinessInputs(supabase: any, userId: string) {
  const ref = await referenceReader();
  const [{ data: observations }, { data: kinds }, { data: thresholds }] = await Promise.all([
    supabase.from("steward_observations").select("event_name, score_value, occurred_at").eq("user_id", userId),
    ref.from("steward_observation_kinds").select("event_name, weight, window_days").eq("is_active", true),
    ref.from("steward_thresholds").select("standing, min_score").eq("is_active", true),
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
        const last = (observations ?? []).sort(
          (a, b) => new Date(b.occurred_at).getTime() - new Date(a.occurred_at).getTime(),
        )[0];
        candidates.push({
          user_id: user.id,
          full_name: user.full_name,
          email: null,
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

    const [{ data: standings }, { data: profiles }] = await Promise.all([
      context.supabase
        .from("steward_standing")
        .select("*")
        .order("inducted_at", { ascending: false }),
      context.supabase.from("profiles").select("id, full_name, avatar_url"),
    ]);

    const profileMap = new Map((profiles ?? []).map((p: any) => [p.id, p]));

    const rows = (standings ?? []) as StewardStandingRow[];

    const result = rows.map((r) => {
      const profile = profileMap.get(r.user_id);
      return {
        user_id: r.user_id,
        full_name: profile?.full_name ?? null,
        avatar_url: profile?.avatar_url ?? null,
        standing: r.standing,
        score: r.score,
        inducted_at: r.inducted_at,
        inducted_by: r.inducted_by,
        revoked_at: r.revoked_at,
        reason: r.reason,
      };
    });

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

// ---------------------------------------------------------------- evaluation

export const listEvaluableUsers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdmin(context);
    const [{ data: profiles }, { data: standings }] = await Promise.all([
      context.supabase.from("profiles").select("id, full_name, avatar_url").order("full_name"),
      context.supabase.from("steward_standing").select("user_id, standing"),
    ]);
    const standingMap = new Map((standings ?? []).map((s: any) => [s.user_id, s.standing]));
    return (profiles ?? []).map((p: any) => ({
      user_id: p.id,
      full_name: p.full_name,
      avatar_url: p.avatar_url,
      standing: (standingMap.get(p.id) ?? null) as StewardStandingValue | null,
    })) as EvaluableUser[];
  });

/**
 * Full evaluation for one candidate: persisted standing, readiness score,
 * per-signal pass/fail criteria, and the standing ladder with shortfalls.
 */
export const evaluateCandidate = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { user_id?: string }) => ({ user_id: i.user_id ?? null }))
  .handler(async ({ context, data }) => {
    const uid = data.user_id ?? context.userId;
    if (uid !== context.userId) await requireAdmin(context);

    const [{ data: profile }, { data: standing }, { data: observations }, { data: kinds }, { data: thresholds }] =
      await Promise.all([
        context.supabase.from("profiles").select("id, full_name, avatar_url").eq("id", uid).maybeSingle(),
        context.supabase.from("steward_standing").select("*").eq("user_id", uid).maybeSingle(),
        context.supabase
          .from("steward_observations")
          .select("id, event_name, score_value, occurred_at, created_at, event_id, metadata")
          .eq("user_id", uid)
          .order("occurred_at", { ascending: false }),
        context.supabase.from("steward_observation_kinds").select("*").eq("is_active", true).order("weight", { ascending: false }),
        context.supabase.from("steward_thresholds").select("*").eq("is_active", true).order("min_score"),
      ]);

    const obsRows = (observations ?? []) as (Pick<
      StewardObservationRow,
      "id" | "event_name" | "score_value" | "occurred_at" | "created_at" | "event_id" | "metadata"
    >)[];
    const obs = obsRows.map((o) => ({
      event_name: o.event_name,
      score_value: o.score_value,
      occurred_at: o.occurred_at,
    }));
    const kindRows = (kinds ?? []) as StewardObservationKindRow[];
    const thresholdRows = (thresholds ?? []) as StewardThresholdRow[];

    const kindMap: Record<string, { weight: number; window_days: number | null }> = {};
    for (const k of kindRows) kindMap[k.event_name] = { weight: k.weight, window_days: k.window_days };
    const thresholdMap: Record<string, { min_score: number }> = {};
    for (const t of thresholdRows) thresholdMap[t.standing] = { min_score: t.min_score };

    const readiness = computeReadiness({ observations: obs, kinds: kindMap, thresholds: thresholdMap });

    const now = Date.now();
    const criteria: CriterionEvaluation[] = kindRows.map((k) => {
      const mine = obs.filter((o) => o.event_name === k.event_name);
      let inWindow = 0;
      let expired = 0;
      for (const o of mine) {
        if (k.window_days != null && k.window_days > 0) {
          const ageDays = (now - new Date(o.occurred_at).getTime()) / 86_400_000;
          if (ageDays > k.window_days) { expired += 1; continue; }
        }
        inWindow += 1;
      }
      const last = mine[0]?.occurred_at ?? null;
      return {
        event_name: k.event_name,
        description: k.description,
        weight: k.weight,
        window_days: k.window_days,
        observation_count: inWindow,
        expired_count: expired,
        contribution: Number((readiness.contributions[k.event_name] ?? 0).toFixed(3)),
        last_observed_at: last,
        status: inWindow > 0 ? "passing" : mine.length > 0 ? "stale" : "missing",
      };
    });

    const ladder: ThresholdEvaluation[] = thresholdRows.map((t) => ({
      standing: t.standing,
      min_score: t.min_score,
      description: t.description,
      met: readiness.score >= t.min_score,
      shortfall: Number(Math.max(0, t.min_score - readiness.score).toFixed(3)),
    }));

    const kindByName: Record<string, StewardObservationKindRow> = {};
    for (const k of kindRows) kindByName[k.event_name] = k;

    const evidence_timeline: EvidenceTimelineEntry[] = obsRows.map((o) => {
      const kind = kindByName[o.event_name];
      const ageDays = (now - new Date(o.occurred_at).getTime()) / 86_400_000;
      const counted =
        !kind?.window_days || kind.window_days <= 0 ? true : ageDays <= kind.window_days;
      const meta = (o.metadata ?? {}) as Record<string, unknown>;
      const note = typeof meta["note"] === "string" ? (meta["note"] as string) : null;
      const source =
        typeof meta["source"] === "string"
          ? (meta["source"] as string)
          : o.event_id
            ? "system_event"
            : "unattributed";
      return {
        id: o.id,
        event_name: o.event_name,
        signal_description: kind?.description ?? null,
        occurred_at: o.occurred_at,
        recorded_at: o.created_at,
        score_value: o.score_value,
        source,
        note,
        event_id: o.event_id ?? null,
        counted,
        age_days: Math.max(0, Math.floor(ageDays)),
      };
    });

    return {
      user_id: uid,
      full_name: (profile as any)?.full_name ?? null,
      avatar_url: (profile as any)?.avatar_url ?? null,
      standing: (standing ?? null) as StewardStandingRow | null,
      readiness,
      criteria,
      ladder,
      observation_count: obs.length,
      last_observation_at: obs[0]?.occurred_at ?? null,
      recent_observations: obs.slice(0, 12),
      evidence_timeline,
    } satisfies CandidateEvaluation;
  });


// ---------------------------------------------------------------- candidate actions

/**
 * Ask for a human assessment review of a candidate. Evidence-only: this emits
 * an event for the Steward pillar, it does not change standing.
 */
export const requestAssessmentReview = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { user_id?: string; note?: string }) => ({
    user_id: i.user_id ?? null,
    note: i.note?.trim() ? i.note.trim() : null,
  }))
  .handler(async ({ data, context }) => {
    const uid = data.user_id ?? context.userId;
    if (uid !== context.userId) await requireAdmin(context);

    const inputs = await fetchReadinessInputs(context.supabase, uid);
    const readiness = computeReadiness(inputs);

    await adminEmitEvents(
      [
        {
          name: "steward.induction.review_requested",
          pillar: "steward",
          cellKind: "steward_standing",
          cellId: uid,
          payload: {
            note: data.note,
            score: readiness.score,
            recommendation: readiness.recommendation,
            requested_by: context.userId,
          },
        },
      ],
      { actorUserId: context.userId },
    );

    return { ok: true, score: readiness.score, recommendation: readiness.recommendation };
  });

/**
 * Submit missing evidence for a candidate signal. Records a steward
 * observation (which feeds readiness) and emits the corresponding event.
 */
export const submitCandidateEvidence = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { user_id: string; event_name: string; note?: string; occurred_at?: string }) => ({
    user_id: required(i.user_id, "user_id"),
    event_name: required(i.event_name, "event_name"),
    note: i.note?.trim() ? i.note.trim() : null,
    occurred_at: i.occurred_at ?? null,
  }))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    // Evidence about yourself must come from someone else (also enforced in the database).
    if (data.user_id === context.userId) {
      throw new Error("You cannot record steward evidence about yourself");
    }

    const { data: kind, error: kindError } = await context.supabase
      .from("steward_observation_kinds")
      .select("event_name, weight, is_active")
      .eq("event_name", data.event_name)
      .maybeSingle();
    if (kindError) throw new Error(kindError.message);
    if (!kind) throw new Error(`Unknown observation kind: ${data.event_name}`);
    if (!kind.is_active) throw new Error(`Observation kind is inactive: ${data.event_name}`);

    const occurredAt = data.occurred_at ?? new Date().toISOString();

    const { error } = await context.supabase.from("steward_observations").insert({
      user_id: data.user_id,
      event_name: data.event_name,
      score_value: kind.weight ?? 1,
      occurred_at: occurredAt,
      metadata: { source: "manual_submission", note: data.note, submitted_by: context.userId },
    });
    if (error) throw new Error(error.message);

    await adminEmitEvents(
      [
        {
          name: "steward.induction.evidence_submitted",
          pillar: "steward",
          cellKind: "steward_standing",
          cellId: data.user_id,
          payload: { event_name: data.event_name, note: data.note, occurred_at: occurredAt },
        },
      ],
      { actorUserId: context.userId },
    );

    return { ok: true };
  });
