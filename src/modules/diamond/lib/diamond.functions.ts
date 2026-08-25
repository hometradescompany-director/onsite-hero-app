// Diamond — server functions (thin wrappers only).
// Module scope holds imports and exported server-function declarations only.

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const listDiamondState = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const mod = await import("./diamond.server");
    await mod.assertStaff(context.supabase, context.userId);
    const [targets, runs, findings, refusals, tasks, stop] = await Promise.all([
      mod.listTargets(),
      mod.listRuns(),
      mod.listFindings(),
      mod.listRefusals(),
      mod.listRemediationTasks(),
      mod.emergencyStopEngaged(),
    ]);
    return { targets, runs, findings, refusals, tasks, emergency_stop: stop };
  });

export const registerDiamondTarget = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { label: string; includeHosts: string; excludeHosts?: string; includePaths?: string; excludePaths?: string }) => {
    const label = (i.label ?? "").trim();
    if (label.length < 3) throw new Error("A target needs a recognisable label.");
    const split = (v?: string) =>
      (v ?? "")
        .split(/[\s,]+/)
        .map((s) => s.trim())
        .filter(Boolean);
    const includeHosts = split(i.includeHosts);
    if (includeHosts.length === 0) throw new Error("At least one in-scope host is required.");
    return {
      label,
      includeHosts,
      excludeHosts: split(i.excludeHosts),
      includePaths: split(i.includePaths),
      excludePaths: split(i.excludePaths),
    };
  })
  .handler(async ({ data, context }) => {
    const mod = await import("./diamond.server");
    await mod.assertOwnerOrAdmin(context.supabase, context.userId);
    return mod.registerTarget({
      operatorId: context.userId,
      label: data.label,
      scope: {
        includeHosts: data.includeHosts,
        excludeHosts: data.excludeHosts,
        includePaths: data.includePaths,
        excludePaths: data.excludePaths,
      },
    });
  });

export const attestDiamondOwnership = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { targetId: string; basis: string; statement: string; days?: number }) => {
    if (!i?.targetId) throw new Error("targetId is required");
    const basis = i.basis;
    if (!["self_owned", "written_permission", "bug_bounty_scope"].includes(basis)) {
      throw new Error("An attestation must be grounded in ownership, written permission, or a published programme scope.");
    }
    return { targetId: i.targetId, basis: basis as never, statement: (i.statement ?? "").trim(), days: Number(i.days ?? 30) };
  })
  .handler(async ({ data, context }) => {
    const mod = await import("./diamond.server");
    await mod.assertOwnerOrAdmin(context.supabase, context.userId);
    return mod.attestOwnership({ operatorId: context.userId, ...data });
  });

export const revokeDiamondAttestation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { attestationId: string }) => {
    if (!i?.attestationId) throw new Error("attestationId is required");
    return { attestationId: i.attestationId };
  })
  .handler(async ({ data, context }) => {
    const mod = await import("./diamond.server");
    await mod.assertOwnerOrAdmin(context.supabase, context.userId);
    return mod.revokeAttestation(context.userId, data.attestationId);
  });

export const runDiamondAssessment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { targetId: string; origin: string; reason: string; probeIds?: string[] }) => {
    if (!i?.targetId) throw new Error("targetId is required");
    let origin: string;
    try {
      origin = new URL(i.origin).origin;
    } catch {
      throw new Error("origin must be an absolute URL such as https://example.com");
    }
    return { targetId: i.targetId, origin, reason: (i.reason ?? "").trim(), probeIds: i.probeIds as never };
  })
  .handler(async ({ data, context }) => {
    const mod = await import("./diamond.server");
    const roles = await mod.assertStaff(context.supabase, context.userId);
    return mod.runPassiveAssessment({ operatorId: context.userId, operatorRoles: roles, ...data });
  });

export const abortDiamond = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { note?: string }) => ({ note: (i?.note ?? "").trim() || null }))
  .handler(async ({ data, context }) => {
    const mod = await import("./diamond.server");
    await mod.assertStaff(context.supabase, context.userId);
    return mod.abortAllRuns(context.userId, data.note);
  });

export const setDiamondEmergencyStop = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { on: boolean; note?: string }) => ({ on: Boolean(i?.on), note: (i?.note ?? "").trim() || null }))
  .handler(async ({ data, context }) => {
    const mod = await import("./diamond.server");
    // Engaging the stop is available to any staff member; releasing it is not.
    if (data.on) await mod.assertStaff(context.supabase, context.userId);
    else await mod.assertOwnerOrAdmin(context.supabase, context.userId);
    return mod.setEmergencyStop(context.userId, data.on, data.note);
  });

export const openDiamondRemediation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { findingId: string; title: string }) => {
    if (!i?.findingId) throw new Error("findingId is required");
    const title = (i.title ?? "").trim();
    if (title.length < 4) throw new Error("A remediation task needs a title.");
    return { findingId: i.findingId, title };
  })
  .handler(async ({ data, context }) => {
    const mod = await import("./diamond.server");
    await mod.assertStaff(context.supabase, context.userId);
    return mod.createRemediationTask({ operatorId: context.userId, ...data });
  });

export const retestDiamondFinding = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { findingId: string; origin: string }) => {
    if (!i?.findingId) throw new Error("findingId is required");
    let origin: string;
    try {
      origin = new URL(i.origin).origin;
    } catch {
      throw new Error("origin must be an absolute URL");
    }
    return { findingId: i.findingId, origin };
  })
  .handler(async ({ data, context }) => {
    const mod = await import("./diamond.server");
    const roles = await mod.assertStaff(context.supabase, context.userId);
    return mod.retestFinding({ operatorId: context.userId, operatorRoles: roles, ...data });
  });

export const listDiamondRunResults = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { runId: string }) => {
    if (!i?.runId) throw new Error("runId is required");
    return { runId: i.runId };
  })
  .handler(async ({ data, context }) => {
    const mod = await import("./diamond.server");
    await mod.assertStaff(context.supabase, context.userId);
    return mod.listRunResults(data.runId);
  });

export const loadDiamondRun = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { runId: string }) => {
    if (!i?.runId) throw new Error("runId is required");
    return { runId: i.runId };
  })
  .handler(async ({ data, context }) => {
    const mod = await import("./diamond.server");
    await mod.assertStaff(context.supabase, context.userId);
    return mod.loadRunDetail(data.runId);
  });

export const listDiamondApprovals = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const mod = await import("./diamond.server");
    await mod.assertStaff(context.supabase, context.userId);
    return mod.listTierApprovals();
  });

export const grantDiamondTierApproval = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { targetId?: string | null; tier: string; reason: string; confirmationPhrase?: string; hours?: number }) => ({
    targetId: i?.targetId ?? null,
    tier: String(i?.tier ?? ""),
    reason: (i?.reason ?? "").trim(),
    confirmationPhrase: (i?.confirmationPhrase ?? "").trim() || null,
    hours: Number(i?.hours ?? 2),
  }))
  .handler(async ({ data, context }) => {
    const mod = await import("./diamond.server");
    const roles = await mod.assertOwnerOrAdmin(context.supabase, context.userId);
    return mod.grantTierApproval({ operatorId: context.userId, operatorRoles: roles, ...data });
  });

export const revokeDiamondTierApproval = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { approvalId: string }) => {
    if (!i?.approvalId) throw new Error("approvalId is required");
    return { approvalId: i.approvalId };
  })
  .handler(async ({ data, context }) => {
    const mod = await import("./diamond.server");
    await mod.assertOwnerOrAdmin(context.supabase, context.userId);
    return mod.revokeTierApproval(context.userId, data.approvalId);
  });

export const recordDiamondRemediationFix = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { findingId: string; evidence: string }) => {
    if (!i?.findingId) throw new Error("findingId is required");
    return { findingId: i.findingId, evidence: (i.evidence ?? "").trim() };
  })
  .handler(async ({ data, context }) => {
    const mod = await import("./diamond.server");
    await mod.assertStaff(context.supabase, context.userId);
    return mod.recordRemediationFix({ operatorId: context.userId, ...data });
  });

export const assessAtlasPrePublication = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { origin: string }) => {
    let origin: string;
    try {
      origin = new URL(i.origin).origin;
    } catch {
      throw new Error("origin must be an absolute URL such as https://example.com");
    }
    return { origin };
  })
  .handler(async ({ data, context }) => {
    const mod = await import("./diamond.server");
    const roles = await mod.assertStaff(context.supabase, context.userId);
    return mod.assessAtlasSurface({ operatorId: context.userId, operatorRoles: roles, origin: data.origin });
  });
