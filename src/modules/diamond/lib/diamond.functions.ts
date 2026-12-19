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
    await mod.assertDiamondAction(context.supabase, context.userId, "diamond.target.register");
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
    await mod.assertDiamondAction(context.supabase, context.userId, "diamond.attestation.record", data.targetId);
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
    await mod.assertDiamondAction(context.supabase, context.userId, "diamond.attestation.revoke");
    return mod.revokeAttestation(context.userId, data.attestationId);
  });

export const runDiamondAssessment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { targetId: string; origin: string; reason: string; probeIds?: string[] }) => {
    if (!i?.targetId) throw new Error("targetId is required");
    let origin: string;
    try {
      const url = new URL(i.origin);
      if (url.protocol !== "https:" || !isAtlasOwnHost(url.hostname)) throw new Error("not atlas");
      origin = url.origin;
    } catch {
      throw new Error("Diamond only assesses Atlas's own published or preview addresses.");
    }
    return { targetId: i.targetId, origin, reason: (i.reason ?? "").trim(), probeIds: i.probeIds as never };
  })
  .handler(async ({ data, context }) => {
    const mod = await import("./diamond.server");
    const roles = await mod.assertDiamondAction(context.supabase, context.userId, "diamond.run.start", data.targetId);
    return mod.runPassiveAssessment({ operatorId: context.userId, operatorRoles: roles, ...data });
  });

export const abortDiamond = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { note?: string }) => ({ note: (i?.note ?? "").trim() || null }))
  .handler(async ({ data, context }) => {
    const mod = await import("./diamond.server");
    await mod.assertDiamondAction(context.supabase, context.userId, "diamond.abort");
    return mod.abortAllRuns(context.userId, data.note);
  });

export const setDiamondEmergencyStop = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { on: boolean; note?: string }) => ({ on: Boolean(i?.on), note: (i?.note ?? "").trim() || null }))
  .handler(async ({ data, context }) => {
    const mod = await import("./diamond.server");
    // Engaging the stop is available to any staff member; releasing it is not.
    await mod.assertDiamondAction(
      context.supabase,
      context.userId,
      data.on ? "diamond.emergency_stop.engage" : "diamond.emergency_stop.release",
    );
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
    await mod.assertDiamondAction(context.supabase, context.userId, "diamond.remediation.open");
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
    const roles = await mod.assertDiamondAction(context.supabase, context.userId, "diamond.remediation.retest");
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
    const roles = await mod.assertTierApproval(context.supabase, context.userId, data.tier, data.targetId);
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
    await mod.assertDiamondAction(context.supabase, context.userId, "diamond.approval.revoke");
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
    await mod.assertDiamondAction(context.supabase, context.userId, "diamond.remediation.claim");
    return mod.recordRemediationFix({ operatorId: context.userId, ...data });
  });

const ATLAS_PROJECT_ID = "d387b620-9214-499c-9e87-1890a12131ad";

/** Server-fixed targets: Atlas's own domain and its Lovable preview/published hosts. */
function isAtlasOwnHost(host: string): boolean {
  const h = host.toLowerCase();
  if (h === "endless-technologies.tech" || h === "www.endless-technologies.tech" || h === "endless-technologies-tech.lovable.app") return true;
  return (
    /^[a-z0-9-]+\.(lovable\.app|lovableproject\.com)$/.test(h) && h.split(".")[0]!.includes(ATLAS_PROJECT_ID)
  );
}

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

// ------------------------------------------------- permission matrix (roles)

export const loadDiamondPermissionMatrix = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const mod = await import("./diamond.server");
    const roles = await mod.assertStaff(context.supabase, context.userId);
    const { projectMatrixForRoles } = await import("./roles");
    return projectMatrixForRoles(roles);
  });

// ------------------------------------------------------------- notifications

export const listDiamondNotifications = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const mod = await import("./diamond.server");
    await mod.assertDiamondAction(context.supabase, context.userId, "diamond.notifications.manage");
    const notif = await import("./notifications.server");
    const [channels, deliveries] = await Promise.all([notif.listChannels(), notif.listDeliveries()]);
    return { channels, deliveries };
  });

export const createDiamondNotificationChannel = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { label: string; kind: string; destination: string; events: string[]; signingSecret?: string }) => ({
    label: String(i?.label ?? ""),
    kind: String(i?.kind ?? "webhook"),
    destination: String(i?.destination ?? ""),
    events: Array.isArray(i?.events) ? i.events.map(String) : [],
    signingSecret: (i?.signingSecret ?? "").trim() || null,
  }))
  .handler(async ({ data, context }) => {
    const mod = await import("./diamond.server");
    await mod.assertDiamondAction(context.supabase, context.userId, "diamond.notifications.manage");
    const notif = await import("./notifications.server");
    return notif.createChannel({ operatorId: context.userId, ...data });
  });

export const setDiamondNotificationChannelEnabled = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { channelId: string; enabled: boolean }) => {
    if (!i?.channelId) throw new Error("channelId is required");
    return { channelId: i.channelId, enabled: Boolean(i.enabled) };
  })
  .handler(async ({ data, context }) => {
    const mod = await import("./diamond.server");
    await mod.assertDiamondAction(context.supabase, context.userId, "diamond.notifications.manage");
    const notif = await import("./notifications.server");
    return notif.setChannelEnabled(data.channelId, data.enabled);
  });

export const deleteDiamondNotificationChannel = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { channelId: string }) => {
    if (!i?.channelId) throw new Error("channelId is required");
    return { channelId: i.channelId };
  })
  .handler(async ({ data, context }) => {
    const mod = await import("./diamond.server");
    await mod.assertDiamondAction(context.supabase, context.userId, "diamond.notifications.manage");
    const notif = await import("./notifications.server");
    return notif.deleteChannel(data.channelId);
  });

// ----------------------------------------------------------- run-to-run diff

export const loadDiamondRunDiff = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { baselineRunId: string; retestRunId: string }) => {
    if (!i?.baselineRunId || !i?.retestRunId) throw new Error("Two run ids are required to compare.");
    return { baselineRunId: i.baselineRunId, retestRunId: i.retestRunId };
  })
  .handler(async ({ data, context }) => {
    const mod = await import("./diamond.server");
    await mod.assertStaff(context.supabase, context.userId);
    return mod.loadRunDiff(data.baselineRunId, data.retestRunId);
  });

export const listDiamondTargetRuns = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { targetId: string }) => {
    if (!i?.targetId) throw new Error("targetId is required");
    return { targetId: i.targetId };
  })
  .handler(async ({ data, context }) => {
    const mod = await import("./diamond.server");
    await mod.assertStaff(context.supabase, context.userId);
    return mod.listRunsForTarget(data.targetId);
  });
