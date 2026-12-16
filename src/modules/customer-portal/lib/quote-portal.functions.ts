// Portal quote server functions.
//
// The customer-facing portal at /portal/quote/:publicToken calls these
// wrappers. They proxy to SECURITY DEFINER Postgres RPCs so anon callers
// never touch the underlying tables directly — the RPC is the security
// boundary. Staff-only server fns use requireSupabaseAuth.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

// The portal RPCs are no longer executable by anon/authenticated roles: the
// opaque token is the credential, and this trusted server layer is the only
// caller. Loaded inside handlers so the server-only module never reaches the
// client bundle.
const portalClient = async () =>
  (await import("@/integrations/supabase/client.server")).supabaseAdmin;

const TokenSchema = z.string().uuid();

// ----- Public (anon) -------------------------------------------------------

export const getPortalQuote = createServerFn({ method: "POST" })
  .inputValidator((raw: { token: string }) => ({ token: TokenSchema.parse(raw.token) }))
  .handler(async ({ data }) => {
    const sb = await portalClient();
    const { data: quote, error } = await sb.rpc("portal_get_quote" as never, {
      _token: data.token,
    } as never);
    if (error) throw new Error(error.message);
    return quote as unknown as PortalQuotePayload | null;
  });

export const updatePortalSelection = createServerFn({ method: "POST" })
  .inputValidator((raw: {
    token: string; instanceId: string; optionGroupId: string; optionId: string;
  }) => ({
    token: TokenSchema.parse(raw.token),
    instanceId: z.string().uuid().parse(raw.instanceId),
    optionGroupId: z.string().uuid().parse(raw.optionGroupId),
    optionId: z.string().uuid().parse(raw.optionId),
  }))
  .handler(async ({ data }) => {
    const sb = await portalClient();
    const { error } = await sb.rpc("portal_update_selection" as never, {
      _token: data.token, _instance_id: data.instanceId,
      _option_group_id: data.optionGroupId, _option_id: data.optionId,
    } as never);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const requestPortalChanges = createServerFn({ method: "POST" })
  .inputValidator((raw: { token: string; message: string; name: string; email: string }) => ({
    token: TokenSchema.parse(raw.token),
    message: z.string().trim().min(1).max(2000).parse(raw.message),
    name: z.string().trim().min(1).max(120).parse(raw.name),
    email: z.string().trim().email().max(255).parse(raw.email),
  }))
  .handler(async ({ data }) => {
    const sb = await portalClient();
    const { error } = await sb.rpc("portal_request_changes" as never, {
      _token: data.token, _message: data.message, _name: data.name, _email: data.email,
    } as never);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// Issues a verification code. The plaintext code is NEVER returned to the
// portal caller — that would defeat the check, since the quote link alone
// would then be enough to accept. Until automated email delivery is
// configured, the code is held staff-side for 15 minutes so the team can
// relay it to the customer (see getPendingPortalOtp below).
export const issuePortalOtp = createServerFn({ method: "POST" })
  .inputValidator((raw: { token: string; email: string }) => ({
    token: TokenSchema.parse(raw.token),
    email: z.string().trim().email().max(255).parse(raw.email),
  }))
  .handler(async ({ data }) => {
    const sb = await portalClient();
    const { recordPortalAudit } = await import("./portal-audit.server");
    const { PORTAL_AUDIT_EVENTS, classifyOtpFailure } = await import("./portal-audit");
    const { error } = await sb.rpc("portal_issue_otp" as never, {
      _token: data.token, _email: data.email,
    } as never);
    await recordPortalAudit({
      event: PORTAL_AUDIT_EVENTS.otpIssued,
      token: data.token,
      email: data.email,
      outcome: error ? "failure" : "success",
      ...(error ? { detail: { reason: classifyOtpFailure(error.message) } } : {}),
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// Staff-only: reads the pending (unused, unexpired) verification code for a
// quote so the team can relay it to the customer. Gated in-database by
// is_staff(auth.uid()).
export type PendingPortalOtp =
  | { pending: false }
  | { pending: true; code: string; email: string; expires_at: string; requested_at: string };

export const getPendingPortalOtp = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: { quoteId: string }) => ({
    quoteId: z.string().uuid().parse(raw.quoteId),
  }))
  .handler(async ({ data, context }) => {
    const { data: staff, error: roleErr } = await context.supabase.rpc("is_staff", {
      _user_id: context.userId,
    });
    if (roleErr) throw roleErr;
    if (!staff) throw new Error("Forbidden — staff role required");

    const { data: inOrg, error: orgErr } = await context.supabase.rpc("quote_in_active_org", {
      _quote_id: data.quoteId,
    });
    if (orgErr) throw orgErr;
    if (!inOrg) throw new Error("Forbidden — quote is not in your active organisation");

    const sb = await portalClient();
    const { data: res, error } = await sb.rpc("portal_pending_otp" as never, {
      _quote_id: data.quoteId,
    } as never);
    const { recordPortalAudit } = await import("./portal-audit.server");
    const { PORTAL_AUDIT_EVENTS } = await import("./portal-audit");
    await recordPortalAudit({
      event: PORTAL_AUDIT_EVENTS.otpPendingViewed,
      cellKind: "quote",
      cellId: data.quoteId,
      outcome: error ? "failure" : "success",
      detail: { actor_user_id: context.userId },
    });
    if (error) throw new Error(error.message);
    return (res ?? { pending: false }) as unknown as PendingPortalOtp;
  });




export const acceptPortalQuote = createServerFn({ method: "POST" })
  .inputValidator((raw: {
    token: string; name: string; email: string; otp: string;
    ip?: string | null; userAgent?: string | null;
  }) => ({
    token: TokenSchema.parse(raw.token),
    name: z.string().trim().min(1).max(120).parse(raw.name),
    email: z.string().trim().email().max(255).parse(raw.email),
    otp: z.string().trim().regex(/^\d{6}$/).parse(raw.otp),
    ip: raw.ip ?? null, userAgent: raw.userAgent ?? null,
  }))
  .handler(async ({ data }) => {
    const sb = await portalClient();
    const { recordPortalAudit } = await import("./portal-audit.server");
    const { PORTAL_AUDIT_EVENTS, classifyOtpFailure } = await import("./portal-audit");
    const { parsePortalAcceptResult } = await import("./portal-otp-response");
    const { data: res, error } = await sb.rpc("portal_accept_quote" as never, {
      _token: data.token, _name: data.name, _email: data.email, _otp: data.otp,
      _ip: data.ip, _ua: data.userAgent,
    } as never);
    if (error) {
      await recordPortalAudit({
        event: PORTAL_AUDIT_EVENTS.otpAcceptFailed,
        token: data.token,
        email: data.email,
        outcome: "failure",
        detail: { reason: classifyOtpFailure(error.message) },
      });
      throw new Error(error.message);
    }
    const decision = parsePortalAcceptResult(res);
    await recordPortalAudit({
      event: decision.accepted
        ? PORTAL_AUDIT_EVENTS.otpAcceptSucceeded
        : PORTAL_AUDIT_EVENTS.otpAcceptFailed,
      token: data.token,
      email: data.email,
      outcome: decision.accepted ? "success" : "failure",
      ...(!decision.accepted ? { detail: { reason: decision.status } } : {}),
    });
    if (!decision.accepted) throw new Error(decision.publicMessage);
    return { ok: true, snapshot_id: decision.snapshot_id };
  });

// Declining locks the quote, so it needs the same verified code as accepting:
// the link alone is not proof that the customer made the decision.
export const declinePortalQuote = createServerFn({ method: "POST" })
  .inputValidator((raw: {
    token: string; reason: string; name: string; email: string; otp: string;
    ip?: string | null; userAgent?: string | null;
  }) => ({
    token: TokenSchema.parse(raw.token),
    reason: z.string().trim().min(1).max(2000).parse(raw.reason),
    name: z.string().trim().min(1).max(120).parse(raw.name),
    email: z.string().trim().email().max(255).parse(raw.email),
    otp: z.string().trim().regex(/^\d{6}$/).parse(raw.otp),
    ip: raw.ip ?? null, userAgent: raw.userAgent ?? null,
  }))
  .handler(async ({ data }) => {
    const sb = await portalClient();
    const { parsePortalDeclineResult } = await import("./portal-otp-response");
    const { data: res, error } = await sb.rpc("portal_decline_quote" as never, {
      _token: data.token, _reason: data.reason, _name: data.name, _email: data.email,
      _otp: data.otp, _ip: data.ip, _ua: data.userAgent,
    } as never);
    if (error) throw new Error(error.message);
    const decision = parsePortalDeclineResult(res);
    if (!decision.declined) throw new Error(decision.publicMessage);
    return { ok: true, snapshot_id: decision.snapshot_id };
  });

// ----- Staff (authenticated) ----------------------------------------------

export const publishQuoteToPortal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: { quoteId: string }) => ({
    quoteId: z.string().uuid().parse(raw.quoteId),
  }))
  .handler(async ({ data, context }) => {
    const { data: staff, error: roleErr } = await context.supabase.rpc("is_staff", {
      _user_id: context.userId,
    });
    if (roleErr) throw roleErr;
    if (!staff) throw new Error("Forbidden — staff role required");

    const sb = await portalClient();
    const { error } = await sb.rpc("portal_publish_quote" as never, {
      _quote_id: data.quoteId, _actor: context.userId,
    } as never);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ----- Types ---------------------------------------------------------------

export interface PortalOption {
  id: string;
  label: string;
  description: string | null;
  price_delta: number;
  hours_delta: number;
  is_default: boolean;
  position: number;
  customer_selectable: boolean;
}
export interface PortalOptionGroup {
  id: string; name: string; kind: string;
  is_required: boolean; position: number;
  options: PortalOption[];
}
export interface PortalSelection {
  option_group_id: string; option_id: string;
  quantity: number; custom_value: string | null;
}
export interface PortalInstance {
  id: string; quote_module_id: string;
  label: string | null; quantity: number; notes: string | null; position: number;
  cached_total: number | null; cached_hours: number | null;
  module: { name: string; category: string | null; description: string | null } | null;
  groups: PortalOptionGroup[];
  selections: PortalSelection[];
}
export interface PortalQuotePayload {
  quote: {
    id: string; number: string; title: string; status: string;
    subtotal: number; tax: number; total: number; gst_rate: number;
    deposit_pct: number; deposit_amount: number;
    whats_included: string | null; conditions: string | null; warranty: string | null;
    valid_until: string | null; sent_at: string | null;
    accepted_at: string | null; declined_at: string | null;
  };
  customer: { name: string; address: string | null } | null;
  property: {
    address_line1: string; suburb: string | null; state: string | null; postcode: string | null;
  } | null;
  instances: PortalInstance[];
}
