// Researcher Access — server functions (thin wrappers only).
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const inviteResearcher = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { email: string; invitee_name?: string; institution?: string; note?: string; days?: number }) => {
    const email = (i.email ?? "").trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error("A valid email address is required");
    return {
      email,
      invitee_name: i.invitee_name?.trim() || null,
      institution: i.institution?.trim() || null,
      note: i.note?.trim() || null,
      days: Math.min(Math.max(Number(i.days ?? 30), 1), 180),
    };
  })
  .handler(async ({ data, context }) => {
    const mod = await import("./research-access.server");
    await mod.assertAdminOrOwner(context.supabase, context.userId);
    return mod.createInvitation({ actorUserId: context.userId, ...data });
  });

export const listResearcherInvitations = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const mod = await import("./research-access.server");
    await mod.assertAdminOrOwner(context.supabase, context.userId);
    return mod.listInvitations();
  });

export const revokeResearcherAccess = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { invitation_id: string }) => {
    if (!i?.invitation_id) throw new Error("invitation_id is required");
    return { invitation_id: i.invitation_id };
  })
  .handler(async ({ data, context }) => {
    const mod = await import("./research-access.server");
    await mod.assertAdminOrOwner(context.supabase, context.userId);
    return mod.revokeInvitation(context.userId, data.invitation_id);
  });

export const acceptResearcherInvitation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { token: string }) => {
    if (!i?.token) throw new Error("token is required");
    return { token: i.token };
  })
  .handler(async ({ data, context }) => {
    const mod = await import("./research-access.server");
    const email = (context.claims as any)?.email ?? null;
    return mod.acceptInvitation({ token: data.token, userId: context.userId, email });
  });
