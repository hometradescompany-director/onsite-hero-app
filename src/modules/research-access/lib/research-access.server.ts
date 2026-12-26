// Researcher Access — server-only helpers (service role).
// Kept out of the *.functions.ts module so server-function splitting stays safe.
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { adminEmitEvents } from "@/modules/steward/lib/admin-emit";
import type { ResearcherInvitationRow } from "../types";

export async function assertAdminOrOwner(supabase: any, userId: string) {
  const { data } = await supabase.from("user_roles").select("role").eq("user_id", userId);
  const roles = ((data ?? []) as { role: string }[]).map((r) => r.role);
  if (!roles.includes("admin") && !roles.includes("owner")) {
    throw new Error("Denied: owner or admin role required to manage researcher access");
  }
}

function randomToken(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function createInvitation(input: {
  actorUserId: string;
  email: string;
  invitee_name: string | null;
  institution: string | null;
  note: string | null;
  days: number;
}): Promise<ResearcherInvitationRow> {
  const expires = new Date(Date.now() + input.days * 86_400_000).toISOString();
  const { data, error } = await supabaseAdmin
    .from("researcher_invitations")
    .insert({
      email: input.email.trim().toLowerCase(),
      token: randomToken(),
      invited_by: input.actorUserId,
      invitee_name: input.invitee_name,
      institution: input.institution,
      note: input.note,
      expires_at: expires,
    } as never)
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  await adminEmitEvents(
    [{
      name: "research.invite.created",
      pillar: "steward",
      cellKind: "researcher_invitation",
      cellId: (data as any).id,
      payload: { email: (data as any).email, expires_at: expires },
    }],
    { actorUserId: input.actorUserId },
  );
  return data as unknown as ResearcherInvitationRow;
}

export async function listInvitations(): Promise<ResearcherInvitationRow[]> {
  const { data, error } = await supabaseAdmin
    .from("researcher_invitations")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as ResearcherInvitationRow[];
}

/** Revokes the invitation and removes the researcher role if it was accepted. */
export async function revokeInvitation(actorUserId: string, id: string) {
  const { data: row, error } = await supabaseAdmin
    .from("researcher_invitations")
    .update({
      status: "revoked",
      revoked_by: actorUserId,
      revoked_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    } as never)
    .eq("id", id)
    .select("*")
    .single();
  if (error) throw new Error(error.message);

  const acceptedBy = (row as any)?.accepted_by as string | null;
  if (acceptedBy) {
    await supabaseAdmin
      .from("user_roles")
      .delete()
      .eq("user_id", acceptedBy)
      .eq("role", "researcher" as never);
  }
  await adminEmitEvents(
    [{
      name: "research.access.revoked",
      pillar: "steward",
      cellKind: "researcher_invitation",
      cellId: id,
      payload: { email: (row as any)?.email ?? null, user_id: acceptedBy },
    }],
    { actorUserId },
  );
  return row as unknown as ResearcherInvitationRow;
}

/** Accepts an invitation for the signed-in user. Grants only the researcher role. */
export async function acceptInvitation(input: { token: string; userId: string; email: string | null }) {
  const { data: row } = await supabaseAdmin
    .from("researcher_invitations")
    .select("*")
    .eq("token", input.token)
    .maybeSingle();
  const inv = row as any;
  if (!inv) throw new Error("This invitation link is not valid.");
  if (inv.status === "revoked") throw new Error("This invitation has been revoked.");
  if (inv.status === "accepted" && inv.accepted_by !== input.userId) {
    throw new Error("This invitation has already been used.");
  }
  if (new Date(inv.expires_at).getTime() < Date.now()) {
    throw new Error("This invitation has expired.");
  }
  // An invitation is only as good as its issuer: if the person who sent it no
  // longer manages researcher access, it grants nothing. Unknown means refuse.
  const { data: issuerRoles, error: issuerErr } = await supabaseAdmin
    .from("user_roles")
    .select("role")
    .eq("user_id", inv.invited_by ?? "00000000-0000-0000-0000-000000000000");
  const issuerStillAuthorised = !issuerErr && ((issuerRoles ?? []) as { role: string }[])
    .some((r) => r.role === "admin" || r.role === "owner");
  if (!inv.invited_by || !issuerStillAuthorised) {
    throw new Error("This invitation is no longer valid. Ask for a new one.");
  }
  const invitedEmail = String(inv.email ?? "").toLowerCase();
  if (!input.email || input.email.toLowerCase() !== invitedEmail) {
    throw new Error("This invitation was issued to a different email address. Sign in with the address it was sent to.");
  }
  // The session email claim alone is not proof of mailbox control: require a
  // verified identity for the invited address from the auth server itself.
  const { data: authUser, error: authErr } = await supabaseAdmin.auth.admin.getUserById(input.userId);
  const u = authUser?.user;
  const verifiedIdentity = (u?.identities ?? []).some((i) => {
    const d = (i.identity_data ?? {}) as Record<string, unknown>;
    return String(d["email"] ?? "").toLowerCase() === invitedEmail && d["email_verified"] === true;
  });
  if (authErr || !u || String(u.email ?? "").toLowerCase() !== invitedEmail || !u.email_confirmed_at || !verifiedIdentity) {
    throw new Error("Verify your email address before accepting this invitation.");
  }

  await supabaseAdmin
    .from("user_roles")
    .upsert({ user_id: input.userId, role: "researcher" } as never, { onConflict: "user_id,role" });

  await supabaseAdmin
    .from("researcher_invitations")
    .update({
      status: "accepted",
      accepted_by: input.userId,
      accepted_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    } as never)
    .eq("id", inv.id);

  await adminEmitEvents(
    [{
      name: "research.access.granted",
      pillar: "steward",
      cellKind: "researcher_invitation",
      cellId: inv.id,
      payload: { email: invitedEmail },
    }],
    { actorUserId: input.userId },
  );
  return { ok: true as const, email: invitedEmail };
}
