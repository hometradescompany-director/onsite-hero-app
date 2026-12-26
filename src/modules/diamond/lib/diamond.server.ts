// Diamond — server-only persistence and orchestration (service role).
// Kept out of *.functions.ts so server-function splitting stays safe.

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { adminEmitEvents } from "@/modules/steward/lib/admin-emit";
import { clampEnvelope } from "./envelope";
import { executeRun } from "./executor";
import { canTransition, clampConfidence, reportedSeverity } from "./findings";
import { evaluateDiamondAction } from "./guardian";
import { PASSIVE_BASELINE, PROBE_BY_ID } from "./probes";
import { scopeIsOverBroad } from "./scope";
import type {
  DiamondActors,
  DiamondDecision,
  DiamondTarget,
  OwnershipBasis,
  ProbeId,
  TargetScope,
} from "../types";

export const DIAMOND_AGENT_ID = "agent.diamond.v1";

const db = () => supabaseAdmin as unknown as {
  from: (t: string) => any;
};

export async function operatorRoles(supabase: any, userId: string): Promise<string[]> {
  const { data } = await supabase.from("user_roles").select("role").eq("user_id", userId);
  return ((data ?? []) as { role: string }[]).map((r) => r.role);
}

export async function assertStaff(supabase: any, userId: string) {
  const roles = await operatorRoles(supabase, userId);
  const { permitsDiamondAction } = await import("./roles");
  const decision = permitsDiamondAction("diamond.view", roles);
  if (!decision.allowed) throw new Error("Denied: Diamond is a staff-only capability.");
  return roles;
}

/**
 * Role gate for one console action, resolved from the permission matrix.
 * A denial is recorded as a refusal: an attempted escalation is a security
 * event whether or not it succeeded.
 */
export async function assertDiamondAction(supabase: any, userId: string, action: string, targetId?: string | null) {
  const roles = await assertStaff(supabase, userId);
  const { permitsDiamondAction } = await import("./roles");
  const decision = permitsDiamondAction(action as never, roles);
  if (!decision.allowed) {
    await recordRefusal({
      decision: {
        permitted: false,
        approvalLevel: "none",
        refusals: [decision.reason],
        satisfied: [],
        constrained: "operator",
        reason: decision.reason,
      },
      intent: action,
      tier: "passive_observation",
      operatorId: userId,
      targetId: targetId ?? null,
    });
    throw new Error(decision.reason);
  }
  return roles;
}

/** Tier escalation gate: narrower than the grant action above safe proof. */
export async function assertTierApproval(supabase: any, userId: string, tier: string, targetId?: string | null) {
  const roles = await assertStaff(supabase, userId);
  const { permitsTierApproval } = await import("./roles");
  const decision = permitsTierApproval(tier as never, roles);
  if (!decision.allowed) {
    await recordRefusal({
      decision: {
        permitted: false,
        approvalLevel: "none",
        refusals: [decision.reason],
        satisfied: [],
        constrained: "operator",
        reason: decision.reason,
      },
      intent: "escalate_tier",
      tier,
      operatorId: userId,
      targetId: targetId ?? null,
    });
    throw new Error(decision.reason);
  }
  return roles;
}

export async function assertOwnerOrAdmin(supabase: any, userId: string) {
  const roles = await assertStaff(supabase, userId);
  if (!roles.includes("owner") && !roles.includes("admin")) {
    throw new Error("Denied: registering targets and attesting ownership requires owner or admin.");
  }
  return roles;
}


// ------------------------------------------------------------------ control

export async function emergencyStopEngaged(): Promise<boolean> {
  const { data } = await db().from("diamond_control").select("emergency_stop").eq("id", true).maybeSingle();
  return Boolean(data?.emergency_stop);
}

export async function setEmergencyStop(userId: string, on: boolean, note: string | null) {
  const { error } = await db()
    .from("diamond_control")
    .update({ emergency_stop: on, updated_by: userId, updated_at: new Date().toISOString(), note })
    .eq("id", true);
  if (error) throw new Error(error.message);
  await adminEmitEvents(
    [{
      name: on ? "diamond.emergency_stop.engaged" : "diamond.emergency_stop.released",
      pillar: "steward",
      cellKind: "diamond_control",
      cellId: "global",
      payload: { note },
    }],
    { actorUserId: userId },
  );
  return { emergency_stop: on };
}

// ------------------------------------------------------------------ refusals

/** A blocked action is a security event. It is never silently discarded. */
export async function recordRefusal(input: {
  decision: DiamondDecision;
  intent: string;
  tier: string;
  operatorId: string;
  targetId?: string | null;
  runId?: string | null;
  requestUrl?: string | null;
}) {
  const { error } = await db().from("diamond_refusals").insert({
    run_id: input.runId ?? null,
    target_id: input.targetId ?? null,
    operator_id: input.operatorId,
    agent_id: DIAMOND_AGENT_ID,
    intent: input.intent,
    tier: input.tier,
    constrained: input.decision.constrained,
    refusals: input.decision.refusals,
    reason: input.decision.reason,
    request_url: input.requestUrl ?? null,
  });
  if (error) console.error("[diamond] refusal record failed", error.message);
  await adminEmitEvents(
    [{
      name: "diamond.refused",
      pillar: "steward",
      cellKind: "diamond_refusal",
      cellId: input.targetId ?? "unbound",
      payload: {
        intent: input.intent,
        tier: input.tier,
        constrained: input.decision.constrained,
        refusals: input.decision.refusals,
      },
    }],
    { actorUserId: input.operatorId },
  );
}

// ------------------------------------------------------------------- targets

function rowToScope(row: any): TargetScope {
  return {
    includeHosts: row.include_hosts ?? [],
    excludeHosts: row.exclude_hosts ?? [],
    includePaths: row.include_paths ?? [],
    excludePaths: row.exclude_paths ?? [],
  };
}

export async function loadTarget(targetId: string): Promise<DiamondTarget | null> {
  const { data: t } = await db().from("diamond_targets").select("*").eq("id", targetId).maybeSingle();
  if (!t) return null;
  const { data: att } = await db()
    .from("diamond_attestations")
    .select("*")
    .eq("target_id", targetId)
    .is("revoked_at", null)
    .order("expires_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return {
    id: t.id,
    label: t.label,
    enabled: t.enabled,
    scope: rowToScope(t),
    attestation: att
      ? {
          basis: att.basis as OwnershipBasis,
          statement: att.statement,
          attestedByUserId: att.attested_by,
          attestedAt: att.attested_at,
          expiresAt: att.expires_at,
        }
      : null,
  };
}

export async function listTargets() {
  const { data: targets, error } = await db().from("diamond_targets").select("*").order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  const { data: atts } = await db().from("diamond_attestations").select("*").is("revoked_at", null);
  return (targets ?? []).map((t: any) => {
    const att = (atts ?? [])
      .filter((a: any) => a.target_id === t.id)
      .sort((a: any, b: any) => Date.parse(b.expires_at) - Date.parse(a.expires_at))[0];
    return {
      ...t,
      attestation: att ?? null,
      attestation_valid: att ? Date.parse(att.expires_at) > Date.now() : false,
    };
  });
}

export async function registerTarget(input: {
  operatorId: string;
  label: string;
  scope: TargetScope;
}) {
  const draft: DiamondTarget = { id: "draft", label: input.label, scope: input.scope, attestation: null, enabled: true };
  const actors: DiamondActors = { operatorUserId: input.operatorId, agentId: DIAMOND_AGENT_ID, operatorRoles: [] };
  const decision = evaluateDiamondAction({
    intent: "register_target",
    tier: "passive_observation",
    target: draft,
    actors,
    emergencyStop: await emergencyStopEngaged(),
  });
  if (!decision.permitted) {
    await recordRefusal({ decision, intent: "register_target", tier: "passive_observation", operatorId: input.operatorId });
    throw new Error(`Target refused. ${decision.refusals.join(" ")}`);
  }
  const { data, error } = await db()
    .from("diamond_targets")
    .insert({
      label: input.label,
      include_hosts: input.scope.includeHosts,
      exclude_hosts: input.scope.excludeHosts,
      include_paths: input.scope.includePaths,
      exclude_paths: input.scope.excludePaths,
      created_by: input.operatorId,
    })
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  await adminEmitEvents(
    [{
      name: "diamond.target.registered",
      pillar: "steward",
      cellKind: "diamond_target",
      cellId: data.id,
      payload: { label: input.label, include_hosts: input.scope.includeHosts },
    }],
    { actorUserId: input.operatorId },
  );
  return data;
}

export async function attestOwnership(input: {
  operatorId: string;
  targetId: string;
  basis: OwnershipBasis;
  statement: string;
  days: number;
}) {
  const target = await loadTarget(input.targetId);
  if (!target) throw new Error("Unknown target.");
  const broad = scopeIsOverBroad(target.scope);
  if (broad) throw new Error(`Attestation refused: ${broad}`);
  if (input.basis === "none") throw new Error("An attestation basis of 'none' cannot authorise testing.");
  if (input.statement.trim().length < 12) throw new Error("The attestation statement is too thin to stand as provenance.");

  const expires = new Date(Date.now() + Math.min(Math.max(input.days, 1), 90) * 86_400_000).toISOString();
  const { data, error } = await db()
    .from("diamond_attestations")
    .insert({
      target_id: input.targetId,
      basis: input.basis,
      statement: input.statement.trim(),
      attested_by: input.operatorId,
      expires_at: expires,
    })
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  await adminEmitEvents(
    [{
      name: "diamond.attestation.recorded",
      pillar: "steward",
      cellKind: "diamond_target",
      cellId: input.targetId,
      payload: { basis: input.basis, expires_at: expires },
    }],
    { actorUserId: input.operatorId },
  );
  return data;
}

export async function revokeAttestation(operatorId: string, attestationId: string) {
  const { error } = await db()
    .from("diamond_attestations")
    .update({ revoked_at: new Date().toISOString(), revoked_by: operatorId })
    .eq("id", attestationId);
  if (error) throw new Error(error.message);
  await adminEmitEvents(
    [{ name: "diamond.attestation.revoked", pillar: "steward", cellKind: "diamond_attestation", cellId: attestationId }],
    { actorUserId: operatorId },
  );
  return { ok: true };
}

// ----------------------------------------------------------------------- runs

export async function runPassiveAssessment(input: {
  operatorId: string;
  operatorRoles: string[];
  targetId: string;
  origin: string;
  reason: string;
  probeIds?: ProbeId[];
}) {
  const target = await loadTarget(input.targetId);
  if (!target) throw new Error("Unknown target.");
  const actors: DiamondActors = {
    operatorUserId: input.operatorId,
    agentId: DIAMOND_AGENT_ID,
    operatorRoles: input.operatorRoles,
  };
  const emergencyStop = await emergencyStopEngaged();
  const envelope = clampEnvelope(undefined);

  // Pre-flight gate for the run as a whole, before a single request is issued.
  const preflight = evaluateDiamondAction({
    intent: "run_probe",
    tier: "passive_observation",
    target,
    actors,
    requestUrl: new URL("/", input.origin).toString(),
    envelope,
    envelopeState: { requestsIssued: 0, inFlight: 0, startedAtMs: Date.now(), lastRequestAtMs: 0, aborted: false },
    emergencyStop,
  });
  if (!preflight.permitted) {
    await recordRefusal({
      decision: preflight,
      intent: "run_probe",
      tier: "passive_observation",
      operatorId: input.operatorId,
      targetId: target.id,
      requestUrl: input.origin,
    });
    throw new Error(`Run refused. ${preflight.refusals.join(" ")}`);
  }
  if (input.reason.trim().length < 8) throw new Error("A run without a stated reason is not authorised.");

  const probeIds = (input.probeIds && input.probeIds.length > 0 ? input.probeIds : PASSIVE_BASELINE).slice();

  const { data: run, error: runErr } = await db()
    .from("diamond_runs")
    .insert({
      target_id: target.id,
      operator_id: input.operatorId,
      agent_id: DIAMOND_AGENT_ID,
      tier: "passive_observation",
      reason: input.reason.trim(),
      envelope: envelope as unknown as Record<string, number>,
      status: "running",
      probes_planned: probeIds.length,
      probes_completed: 0,
    })
    .select("*")
    .single();
  if (runErr) throw new Error(runErr.message);

  const { notifyDiamond } = await import("./notifications.server");
  await adminEmitEvents(
    [{
      name: "diamond.run.started",
      pillar: "steward",
      cellKind: "diamond_run",
      cellId: run.id,
      payload: { target: target.label, probes: probeIds.length, origin: input.origin },
    }],
    { actorUserId: input.operatorId },
  );
  void notifyDiamond("run.started", {
    run_id: run.id,
    target: target.label,
    origin: input.origin,
    probes_planned: probeIds.length,
    reason: input.reason.trim(),
  });

  // Streamed persistence: each probe is written the moment it settles, so
  // subscribers watch progress instead of waiting for the whole run.
  const executed = await executeRun(
    {
      target,
      actors,
      origin: input.origin,
      probeIds,
      envelope,
      emergencyStop,
      // A revoked or expired permission must stop the very next request.
      refreshTarget: () => loadTarget(target.id),
    },
    undefined,
    {
      onResult: async (r, progress) => {
        const { error } = await db().from("diamond_probe_results").insert({
          run_id: run.id,
          probe_id: r.probeId,
          outcome: r.outcome,
          observation: r.observation,
          method: PROBE_BY_ID.get(r.probeId)?.method ?? "unknown",
          status_code: r.status ?? null,
          absence_kind: r.absenceKind ?? null,
          duration_ms: r.durationMs,
        });
        if (error) console.error("[diamond] result insert failed", error.message);
        await db().from("diamond_runs").update({ probes_completed: progress.completed }).eq("id", run.id);
      },
      onRefusal: async (r) => {
        await recordRefusal({
          decision: r.decision,
          intent: "run_probe",
          tier: "passive_observation",
          operatorId: input.operatorId,
          targetId: target.id,
          runId: run.id,
          requestUrl: r.requestUrl,
        });
      },
    },
  );

  // Findings: failures become observations, never confirmations ------------
  const findingRows = executed.results
    .filter((r) => r.outcome === "fail")
    .map((r) => {
      const probe = PROBE_BY_ID.get(r.probeId)!;
      const standing = "suspected_vulnerability" as const;
      return {
        run_id: run.id,
        target_id: target.id,
        probe_id: r.probeId,
        standing,
        severity: reportedSeverity(standing, probe.severityIfFailed),
        confidence: clampConfidence(standing, 0.65),
        title: probe.title,
        observation: r.observation,
        remediation: probe.remediation,
        reproduction: null as string | null,
      };
    });
  let findings: any[] = [];
  if (findingRows.length > 0) {
    const { data, error } = await db().from("diamond_findings").insert(findingRows).select("*");
    if (error) console.error("[diamond] finding insert failed", error.message);
    findings = data ?? [];
  }

  await db()
    .from("diamond_runs")
    .update({
      status: executed.aborted ? "aborted" : "complete",
      abort_reason: executed.abortReason,
      requests_issued: executed.state.requestsIssued,
      probes_completed: executed.results.length,
      finished_at: new Date().toISOString(),
    })
    .eq("id", run.id);

  await adminEmitEvents(
    [{
      name: "diamond.run.completed",
      pillar: "steward",
      cellKind: "diamond_run",
      cellId: run.id,
      payload: {
        target: target.label,
        tier: "passive_observation",
        probes: probeIds.length,
        requests: executed.state.requestsIssued,
        findings: findingRows.length,
        refusals: executed.refusals.length,
        aborted: executed.aborted,
      },
    }],
    { actorUserId: input.operatorId },
  );
  void notifyDiamond("run.completed", {
    run_id: run.id,
    target: target.label,
    origin: input.origin,
    status: executed.aborted ? "aborted" : "complete",
    findings: findingRows.length,
    refusals: executed.refusals.length,
    requests: executed.state.requestsIssued,
  });



  return {
    run: { ...run, status: executed.aborted ? "aborted" : "complete", requests_issued: executed.state.requestsIssued },
    results: executed.results,
    findings,
    refusals: executed.refusals.map((r) => ({ probeId: r.probeId, reason: r.decision.reason, refusals: r.decision.refusals })),
  };
}

export async function abortAllRuns(operatorId: string, note: string | null) {
  await setEmergencyStop(operatorId, true, note ?? "Operator abort");
  const { data } = await db()
    .from("diamond_runs")
    .update({ status: "aborted", abort_reason: note ?? "Operator abort", finished_at: new Date().toISOString() })
    .eq("status", "running")
    .select("id");
  return { aborted: (data ?? []).length };
}

// ------------------------------------------------------------------ readouts

export async function listRuns(limit = 20) {
  const { data, error } = await db().from("diamond_runs").select("*").order("started_at", { ascending: false }).limit(limit);
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function listFindings(limit = 100) {
  const { data, error } = await db().from("diamond_findings").select("*").order("created_at", { ascending: false }).limit(limit);
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function listRefusals(limit = 50) {
  const { data, error } = await db().from("diamond_refusals").select("*").order("created_at", { ascending: false }).limit(limit);
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function listRunResults(runId: string) {
  const { data, error } = await db().from("diamond_probe_results").select("*").eq("run_id", runId).order("created_at");
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function createRemediationTask(input: { operatorId: string; findingId: string; title: string }) {
  const { data, error } = await db()
    .from("diamond_remediation_tasks")
    .insert({ finding_id: input.findingId, title: input.title, created_by: input.operatorId })
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  await db().from("diamond_findings").update({ standing: "remediation_pending", updated_at: new Date().toISOString() }).eq("id", input.findingId);
  await adminEmitEvents(
    [{
      name: "diamond.remediation.opened",
      pillar: "steward",
      cellKind: "diamond_finding",
      cellId: input.findingId,
      payload: { title: input.title },
    }],
    { actorUserId: input.operatorId },
  );
  return data;
}

export async function listRemediationTasks() {
  const { data, error } = await db()
    .from("diamond_remediation_tasks")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw new Error(error.message);
  return data ?? [];
}

/**
 * Retest a single finding after a claimed fix. Verification is a recorded
 * observation, never an assertion: a still-failing probe sends the finding
 * back to confirmed, and only a passing retest reaches verified_fixed.
 */
export async function retestFinding(input: { operatorId: string; operatorRoles: string[]; findingId: string; origin: string }) {
  const { data: finding } = await db().from("diamond_findings").select("*").eq("id", input.findingId).maybeSingle();
  if (!finding) throw new Error("Unknown finding.");
  const outcome = await runPassiveAssessment({
    operatorId: input.operatorId,
    operatorRoles: input.operatorRoles,
    targetId: finding.target_id,
    origin: input.origin,
    reason: `Retest after claimed remediation of ${finding.probe_id}`,
    probeIds: [finding.probe_id as ProbeId],
  });
  const result = outcome.results.find((r) => r.probeId === finding.probe_id);
  const passed = result?.outcome === "pass";
  const nextStanding = passed ? "verified_fixed" : "confirmed_vulnerability";
  const transition = canTransition(finding.standing, nextStanding, {
    hasReproduction: true,
    hasRetestEvidence: passed,
  });
  const diffPair = { baselineRunId: finding.run_id as string, retestRunId: outcome.run.id as string };
  if (!transition.ok) {
    return { transitioned: false, reason: transition.reason, standing: finding.standing, result, ...diffPair };
  }
  await db()
    .from("diamond_findings")
    .update({
      standing: nextStanding,
      severity: reportedSeverity(nextStanding, PROBE_BY_ID.get(finding.probe_id as ProbeId)?.severityIfFailed ?? "info"),
      confidence: clampConfidence(nextStanding, passed ? 0.85 : 0.8),
      reproduction: result?.observation ?? finding.reproduction,
      updated_at: new Date().toISOString(),
    })
    .eq("id", finding.id);
  if (passed) {
    await db()
      .from("diamond_remediation_tasks")
      .update({ status: "closed", completed_at: new Date().toISOString() })
      .eq("finding_id", finding.id)
      .eq("status", "open");
  }
  await adminEmitEvents(
    [{
      name: passed ? "diamond.finding.verified_fixed" : "diamond.finding.retest_failed",
      pillar: "steward",
      cellKind: "diamond_finding",
      cellId: finding.id,
      payload: { probe: finding.probe_id, observation: result?.observation ?? null, retest_run_id: outcome.run.id },
    }],
    { actorUserId: input.operatorId },
  );
  {
    const { notifyDiamond } = await import("./notifications.server");
    void notifyDiamond(passed ? "remediation.verified" : "remediation.failed", {
      finding_id: finding.id,
      probe: finding.probe_id,
      standing: nextStanding,
      observation: result?.observation ?? null,
      baseline_run_id: diffPair.baselineRunId,
      retest_run_id: diffPair.retestRunId,
    });
  }
  return { transitioned: true, standing: nextStanding, reason: transition.reason, result, ...diffPair };
}

// ------------------------------------------------------------- run-to-run diff

/** Two recorded runs, compared. The comparison itself is pure; this only reads. */
export async function loadRunDiff(baselineRunId: string, retestRunId: string) {
  const { diffRuns } = await import("./run-diff");
  const side = async (id: string) => {
    const { data: run } = await db().from("diamond_runs").select("*").eq("id", id).maybeSingle();
    if (!run) throw new Error(`Unknown run ${id}.`);
    const [results, findings] = await Promise.all([
      db().from("diamond_probe_results").select("*").eq("run_id", id).order("created_at"),
      db().from("diamond_findings").select("*").eq("run_id", id).order("created_at"),
    ]);
    return { run, results: results.data ?? [], findings: findings.data ?? [] };
  };
  const [baseline, retest] = await Promise.all([side(baselineRunId), side(retestRunId)]);
  const diff = diffRuns(baseline, retest);
  const { data: target } = await db().from("diamond_targets").select("id, label").eq("id", baseline.run.target_id).maybeSingle();
  return { ...diff, target: target ?? null };
}

/** Candidate runs for the diff picker: same target, most recent first. */
export async function listRunsForTarget(targetId: string, limit = 30) {
  const { data, error } = await db()
    .from("diamond_runs")
    .select("id, started_at, status, reason, probes_planned, probes_completed")
    .eq("target_id", targetId)
    .order("started_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  return data ?? [];
}


// ------------------------------------------------- tier approvals (operator)

export async function listTierApprovals(limit = 50) {
  const { data, error } = await db()
    .from("diamond_tier_approvals")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function grantTierApproval(input: {
  operatorId: string;
  operatorRoles: string[];
  targetId: string | null;
  tier: string;
  reason: string;
  confirmationPhrase: string | null;
  hours: number;
}) {
  const { checkApprovalGrant } = await import("./approvals");
  const check = checkApprovalGrant({
    tier: input.tier,
    reason: input.reason,
    confirmationPhrase: input.confirmationPhrase,
  });
  if (!check.ok) {
    await recordRefusal({
      decision: {
        permitted: false,
        approvalLevel: check.level,
        refusals: [check.reason],
        satisfied: [],
        constrained: "operator",
        reason: check.reason,
      },
      intent: "escalate_tier",
      tier: input.tier,
      operatorId: input.operatorId,
      targetId: input.targetId,
    });
    throw new Error(check.reason);
  }
  if (await emergencyStopEngaged()) {
    throw new Error("Emergency stop is engaged. Release it before recording an approval.");
  }
  const expires = new Date(Date.now() + Math.min(Math.max(input.hours, 1), 24) * 3_600_000).toISOString();
  const { data, error } = await db()
    .from("diamond_tier_approvals")
    .insert({
      target_id: input.targetId,
      tier: input.tier,
      approved_by: input.operatorId,
      reason: input.reason.trim(),
      confirmation_phrase: input.confirmationPhrase,
      expires_at: expires,
    })
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  await adminEmitEvents(
    [{
      name: "diamond.tier_approval.granted",
      pillar: "steward",
      cellKind: "diamond_tier_approval",
      cellId: data.id,
      payload: { tier: input.tier, target_id: input.targetId, expires_at: expires, level: check.level },
    }],
    { actorUserId: input.operatorId },
  );
  return data;
}

export async function revokeTierApproval(operatorId: string, approvalId: string) {
  const { error } = await db()
    .from("diamond_tier_approvals")
    .update({ revoked_at: new Date().toISOString(), revoked_by: operatorId })
    .eq("id", approvalId)
    .is("revoked_at", null);
  if (error) throw new Error(error.message);
  await adminEmitEvents(
    [{
      name: "diamond.tier_approval.revoked",
      pillar: "steward",
      cellKind: "diamond_tier_approval",
      cellId: approvalId,
    }],
    { actorUserId: operatorId },
  );
  return { ok: true };
}

// ------------------------------------------------------------ run provenance

/** Everything recorded about one run: attestations, results, findings, refusals, events. */
export async function loadRunDetail(runId: string) {
  const { data: run, error } = await db().from("diamond_runs").select("*").eq("id", runId).maybeSingle();
  if (error) throw new Error(error.message);
  if (!run) throw new Error("Unknown run.");

  const [target, attestations, results, findings, refusals, events] = await Promise.all([
    db().from("diamond_targets").select("*").eq("id", run.target_id).maybeSingle(),
    db().from("diamond_attestations").select("*").eq("target_id", run.target_id).order("attested_at", { ascending: false }),
    db().from("diamond_probe_results").select("*").eq("run_id", runId).order("created_at"),
    db().from("diamond_findings").select("*").eq("run_id", runId).order("created_at"),
    db().from("diamond_refusals").select("*").eq("run_id", runId).order("created_at"),
    db()
      .from("system_events")
      .select("name, occurred_at, payload, cell_kind, cell_id, actor_user_id")
      .in("cell_id", [runId])
      .order("occurred_at", { ascending: false })
      .limit(50),
  ]);

  const findingRows = findings.data ?? [];
  const findingEvents = findingRows.length
    ? (
        await db()
          .from("system_events")
          .select("name, occurred_at, payload, cell_kind, cell_id, actor_user_id")
          .in("cell_id", findingRows.map((f: any) => f.id))
          .order("occurred_at", { ascending: false })
          .limit(50)
      ).data ?? []
    : [];

  const tasks = findingRows.length
    ? (await db().from("diamond_remediation_tasks").select("*").in("finding_id", findingRows.map((f: any) => f.id))).data ?? []
    : [];

  return {
    run,
    target: target.data ?? null,
    attestations: attestations.data ?? [],
    results: results.data ?? [],
    findings: findingRows,
    refusals: refusals.data ?? [],
    tasks,
    events: [...(events.data ?? []), ...findingEvents].sort(
      (a: any, b: any) => Date.parse(b.occurred_at) - Date.parse(a.occurred_at),
    ),
  };
}

// ----------------------------------------- remediation → verification loop

/**
 * Record a claimed fix with its evidence. This never verifies anything: it
 * moves the finding to 'remediated', which only a passing retest may promote.
 */
export async function recordRemediationFix(input: {
  operatorId: string;
  findingId: string;
  evidence: string;
}) {
  const { data: finding } = await db().from("diamond_findings").select("*").eq("id", input.findingId).maybeSingle();
  if (!finding) throw new Error("Unknown finding.");
  if (input.evidence.trim().length < 12) {
    throw new Error("A claimed fix needs recorded evidence — what changed, and where.");
  }
  const transition = canTransition(finding.standing, "remediated", { hasReproduction: true, hasRetestEvidence: false });
  if (!transition.ok) throw new Error(transition.reason);

  await db()
    .from("diamond_findings")
    .update({
      standing: "remediated",
      severity: reportedSeverity("remediated", PROBE_BY_ID.get(finding.probe_id as ProbeId)?.severityIfFailed ?? "info"),
      confidence: clampConfidence("remediated", 0.7),
      reproduction: `${finding.reproduction ?? ""}\nClaimed fix: ${input.evidence.trim()}`.trim(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", finding.id);

  await db()
    .from("diamond_remediation_tasks")
    .update({ status: "awaiting_verification", notes: input.evidence.trim() })
    .eq("finding_id", finding.id)
    .eq("status", "open");

  await adminEmitEvents(
    [{
      name: "diamond.remediation.claimed",
      pillar: "steward",
      cellKind: "diamond_finding",
      cellId: finding.id,
      payload: { probe: finding.probe_id, evidence: input.evidence.trim() },
    }],
    { actorUserId: input.operatorId },
  );
  return { standing: "remediated" as const };
}

// --------------------------------------------------- pre-publication report

export async function assessAtlasSurface(input: {
  operatorId: string;
  operatorRoles: string[];
  origin: string;
}) {
  const { assessDeploymentSurface } = await import("./self-assessment");
  const verdict = await assessDeploymentSurface({
    origin: input.origin,
    actors: { operatorUserId: input.operatorId, agentId: DIAMOND_AGENT_ID, operatorRoles: input.operatorRoles },
    emergencyStop: await emergencyStopEngaged(),
  });
  await adminEmitEvents(
    [{
      name: "diamond.prepublication.assessed",
      pillar: "steward",
      cellKind: "diamond_assessment",
      cellId: verdict.origin,
      payload: {
        readiness: verdict.readiness,
        blockers: verdict.blockers.length,
        advisories: verdict.advisories.length,
        probes: verdict.results.length,
      },
    }],
    { actorUserId: input.operatorId },
  );
  {
    const { notifyDiamond } = await import("./notifications.server");
    void notifyDiamond("assessment.completed", {
      origin: verdict.origin,
      readiness: verdict.readiness,
      blockers: verdict.blockers.length,
      advisories: verdict.advisories.length,
      probes: verdict.results.length,
    });
  }
  return { ...verdict, operator: { userId: input.operatorId, roles: input.operatorRoles }, generatedAt: new Date().toISOString() };

}
