// Mr Permissions — server functions.
// Single entry point for every permission decision in HTC Hub.
// Callers: `can`, `requirePermission`, `requestApproval`, `approveRequest`,
// `rejectRequest`, `listPermissionsForActor`, `listRolesForActor`,
// `explainPermissionDecision`, and admin listers/toggles for the UI.
//
// Future integrations: command palette actions, AI agent tool-use,
// customer portal, mobile app, field installer uploads.

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { adminEmitEvents } from "@/modules/steward/lib/admin-emit";
import { auditTarget } from "./audit-target";
import type {
  AppRole, PermissionDecision, PermissionRow, RolePermissionRow,
  ApprovalRequestRow, PermissionCheckRow,
} from "../types";

function required<T>(v: T | null | undefined, name: string): T {
  if (v === null || v === undefined || v === "") throw new Error(`${name} is required`);
  return v as T;
}

// -------- Core check ----------------------------------------------------

async function checkDecision(
  supabase: any, userId: string, permission_key: string,
): Promise<PermissionDecision> {
  const { data, error } = await supabase.rpc("has_permission", {
    _user_id: userId, _permission_key: permission_key,
  });
  if (error) return { allowed: false, requires_approval: false, reason: error.message, key: permission_key };
  const row = Array.isArray(data) ? data[0] : data;
  return {
    allowed: !!row?.allowed,
    requires_approval: !!row?.requires_approval,
    reason: row?.reason ?? "no decision",
    key: permission_key,
  };
}

/** can(actor, permission_key) — non-throwing decision, optionally audited. */
export const can = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { permission_key: string; entity_type?: string; entity_id?: string; audit?: boolean }) => ({
    permission_key: required(i.permission_key, "permission_key"),
    entity_type: i.entity_type ?? null,
    entity_id: i.entity_id ?? null,
    audit: !!i.audit,
  }))
  .handler(async ({ data, context }) => {
    const d = await checkDecision(context.supabase, context.userId, data.permission_key);
    if (data.audit) {
      // The record reference is kept only when the caller can reach that record.
      const target = await auditTarget(context.supabase as never, data.entity_type, data.entity_id);
      // The decision was computed above on the server; signed-in callers cannot
      // write permission history themselves, so the record is stored by the server.
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      await supabaseAdmin.from("permission_checks").insert({
        actor_id: context.userId, actor_type: "user",
        permission_key: data.permission_key,
        entity_type: target.entity_type, entity_id: target.entity_id,
        allowed: d.allowed, reason: d.reason,
      });
      await adminEmitEvents([{
        name: d.allowed ? "permission.checked" : "permission.denied",
        pillar: "steward",
        cellKind: target.entity_type ?? undefined,
        cellId: target.entity_id ?? undefined,
        payload: { key: data.permission_key, reason: d.reason, requires_approval: d.requires_approval },
      }], { actorUserId: context.userId });
    }
    return d;
  });

/** requirePermission — throws if denied. Use inside protected server fns. */
export const requirePermission = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { permission_key: string; entity_type?: string; entity_id?: string }) => ({
    permission_key: required(i.permission_key, "permission_key"),
    entity_type: i.entity_type ?? null,
    entity_id: i.entity_id ?? null,
  }))
  .handler(async ({ data, context }) => {
    const d = await checkDecision(context.supabase, context.userId, data.permission_key);
    if (!d.allowed) {
      const target = await auditTarget(context.supabase as never, data.entity_type, data.entity_id);
      await adminEmitEvents([{
        name: "permission.denied", pillar: "steward",
        cellKind: target.entity_type ?? undefined, cellId: target.entity_id ?? undefined,
        payload: { key: data.permission_key, reason: d.reason },
      }], { actorUserId: context.userId });
      throw new Error(`Denied: ${d.reason}`);
    }
    return d;
  });

/** explainPermissionDecision — verbose reason for the UI ("why is this disabled?"). */
export const explainPermissionDecision = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { permission_key: string }) => ({ permission_key: required(i.permission_key, "permission_key") }))
  .handler(async ({ data, context }) => {
    const d = await checkDecision(context.supabase, context.userId, data.permission_key);
    const roles = await context.supabase.from("user_roles").select("role").eq("user_id", context.userId);
    return { ...d, roles: (roles.data ?? []).map((r: any) => r.role as AppRole) };
  });

// -------- Approvals -----------------------------------------------------

export const requestApproval = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { permission_key: string; entity_type?: string; entity_id?: string; reason?: string; payload?: Record<string, unknown> }) => ({
    permission_key: required(i.permission_key, "permission_key"),
    entity_type: i.entity_type ?? null,
    entity_id: i.entity_id ?? null,
    reason: i.reason ?? null,
    payload: i.payload ?? {},
  }))
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase.from("approval_requests").insert({
      requested_by: context.userId,
      permission_key: data.permission_key,
      entity_type: data.entity_type,
      entity_id: data.entity_id,
      request_reason: data.reason,
      payload: data.payload as any,
    }).select("*").single();

    if (error) throw new Error(error.message);
    await adminEmitEvents([{
      name: "approval.requested", pillar: "steward",
      cellKind: data.entity_type ?? undefined, cellId: data.entity_id ?? undefined,
      payload: { key: data.permission_key, request_id: row.id },
    }], { actorUserId: context.userId });
    return row as ApprovalRequestRow;
  });

async function decideRequest(
  supabase: any, userId: string, request_id: string,
  status: "approved" | "rejected", reason: string | null,
) {
  const { data: row, error } = await supabase.from("approval_requests")
    .update({ status, decision_reason: reason, approver_id: userId, decided_at: new Date().toISOString() })
    .eq("id", request_id).eq("status", "pending").select("*").maybeSingle();
  if (error) throw new Error(error.message);
  // A request is decided once: nothing is recorded or announced a second time.
  if (!row) throw new Error("This request has already been decided or does not exist.");
  await adminEmitEvents([{
    name: status === "approved" ? "approval.approved" : "approval.rejected",
    pillar: "steward",
    cellKind: row.entity_type ?? undefined, cellId: row.entity_id ?? undefined,
    payload: { key: row.permission_key, request_id },
  }], { actorUserId: userId });
  return row as ApprovalRequestRow;
}

export const approveRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { request_id: string; reason?: string }) => ({
    request_id: required(i.request_id, "request_id"), reason: i.reason ?? null,
  }))
  .handler(({ data, context }) => decideRequest(context.supabase, context.userId, data.request_id, "approved", data.reason));

export const rejectRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { request_id: string; reason?: string }) => ({
    request_id: required(i.request_id, "request_id"), reason: i.reason ?? null,
  }))
  .handler(({ data, context }) => decideRequest(context.supabase, context.userId, data.request_id, "rejected", data.reason));

// -------- Listers (UI) --------------------------------------------------

export const listPermissions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.from("permissions")
      .select("*").order("module").order("key");
    if (error) throw new Error(error.message);
    return (data ?? []) as PermissionRow[];
  });

export const listRolePermissions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.from("role_permissions")
      .select("id, role, permission_id, requires_approval");
    if (error) throw new Error(error.message);
    return (data ?? []) as RolePermissionRow[];
  });

export const listPermissionsForActor = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { user_id?: string }) => ({ user_id: i.user_id ?? null }))
  .handler(async ({ data, context }) => {
    const uid = data.user_id ?? context.userId;
    const { data: rows, error } = await context.supabase
      .from("role_permissions")
      .select("permission_id, requires_approval, role, permissions(key, module, action, risk_level, requires_approval)")
      .in("role",
        (await context.supabase.from("user_roles").select("role").eq("user_id", uid)).data?.map((r: any) => r.role) ?? []);
    if (error) throw new Error(error.message);
    return rows ?? [];
  });

export const listRolesForActor = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { user_id?: string }) => ({ user_id: i.user_id ?? null }))
  .handler(async ({ data, context }) => {
    const uid = data.user_id ?? context.userId;
    const { data: rows } = await context.supabase.from("user_roles")
      .select("id, role, scope_type, scope_id").eq("user_id", uid);
    return rows ?? [];
  });

export const listApprovalRequests = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { status?: string }) => ({ status: i.status ?? null }))
  .handler(async ({ data, context }) => {
    let q = context.supabase.from("approval_requests").select("*").order("requested_at", { ascending: false }).limit(200);
    if (data.status) q = q.eq("status", data.status);
    const { data: rows, error } = await q;
    if (error) throw new Error(error.message);
    return (rows ?? []) as ApprovalRequestRow[];
  });

export const listPermissionAudit = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.from("permission_checks")
      .select("*").order("checked_at", { ascending: false }).limit(300);
    if (error) throw new Error(error.message);
    return (data ?? []) as PermissionCheckRow[];
  });

// -------- Admin mutations (owner/admin only via RLS) --------------------

export const toggleRolePermission = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { role: AppRole; permission_id: string; grant: boolean; requires_approval?: boolean | null }) => ({
    role: required(i.role, "role"),
    permission_id: required(i.permission_id, "permission_id"),
    grant: !!i.grant,
    requires_approval: i.requires_approval ?? null,
  }))
  .handler(async ({ data, context }) => {
    if (data.grant) {
      const { error } = await context.supabase.from("role_permissions")
        .upsert({ role: data.role, permission_id: data.permission_id, requires_approval: data.requires_approval }, { onConflict: "role,permission_id" });
      if (error) throw new Error(error.message);
      await adminEmitEvents([{
        name: "role.updated", pillar: "steward", cellKind: "role", cellId: data.role,
        payload: { permission_id: data.permission_id, granted: true },
      }], { actorUserId: context.userId });
    } else {
      const { error } = await context.supabase.from("role_permissions")
        .delete().eq("role", data.role).eq("permission_id", data.permission_id);
      if (error) throw new Error(error.message);
      await adminEmitEvents([{
        name: "role.updated", pillar: "steward", cellKind: "role", cellId: data.role,
        payload: { permission_id: data.permission_id, granted: false },
      }], { actorUserId: context.userId });
    }
    return { ok: true };
  });

export const assignUserRole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { user_id: string; role: AppRole; scope_type?: string; scope_id?: string }) => ({
    user_id: required(i.user_id, "user_id"),
    role: required(i.role, "role"),
    scope_type: i.scope_type ?? null,
    scope_id: i.scope_id ?? null,
  }))
  .handler(async ({ data, context }) => {
    // Only an existing owner may grant the owner role; the database enforces
    // the same rule, this gives a clear refusal. Errors deny.
    // Granting a role to yourself is likewise reserved for an owner.
    if (data.role === "owner" || data.user_id === context.userId) {
      const { data: isOwner, error: ownerError } = await context.supabase.rpc("has_role", {
        _user_id: context.userId, _role: "owner",
      });
      if (ownerError || isOwner !== true) {
        throw new Error(data.role === "owner"
          ? "Only an existing owner can grant the owner role"
          : "You cannot grant a role to yourself");
      }
    }
    const { error } = await context.supabase.from("user_roles").insert({
      user_id: data.user_id, role: data.role,
      scope_type: data.scope_type, scope_id: data.scope_id,
    });
    if (error) throw new Error(error.message);
    await adminEmitEvents([{
      name: "role.assigned", pillar: "steward", cellKind: "user", cellId: data.user_id,
      payload: { role: data.role, scope_type: data.scope_type, scope_id: data.scope_id },
    }], { actorUserId: context.userId });
    return { ok: true };
  });

export const removeUserRole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { user_role_id: string }) => ({ user_role_id: required(i.user_role_id, "user_role_id") }))
  .handler(async ({ data, context }) => {
    const { data: row } = await context.supabase.from("user_roles").select("user_id, role").eq("id", data.user_role_id).maybeSingle();
    const { error } = await context.supabase.from("user_roles").delete().eq("id", data.user_role_id);
    if (error) throw new Error(error.message);
    await adminEmitEvents([{
      name: "role.removed", pillar: "steward", cellKind: "user", cellId: row?.user_id ?? undefined,
      payload: { role: (row?.role as string) ?? null, user_role_id: data.user_role_id },
    }], { actorUserId: context.userId });

    return { ok: true };
  });
