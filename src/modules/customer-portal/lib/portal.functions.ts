// Customer portal server functions.
//
// Customer-facing pages at /portal/c/:token call these wrappers. They proxy
// SECURITY DEFINER Postgres RPCs so anon callers never touch the underlying
// tables directly — the RPC is the security boundary.
//
// Staff-only rotation uses requireSupabaseAuth + has_role check inside the RPC.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

// Portal RPCs are service-role only now; the token remains the credential and
// this server layer is the sole caller.
const portalClient = async () =>
  (await import("@/integrations/supabase/client.server")).supabaseAdmin;

const Token = z.string().uuid();
const parseToken = (raw: { token: string }) => ({ token: Token.parse(raw.token) });

async function callRpc(name: string, token: string) {
  const sb = await portalClient();
  const { data, error } = await sb.rpc(name as never, { _token: token } as never);
  if (error) throw new Error(error.message);
  return data as unknown;
}

export const getCustomerPortal = createServerFn({ method: "POST" })
  .inputValidator(parseToken)
  .handler(async ({ data }) => (await callRpc("portal_customer_get", data.token)) as CustomerPortalHome | null);

// Fire-and-forget analytics; never throws to caller.
export const recordCustomerPortalView = createServerFn({ method: "POST" })
  .inputValidator(parseToken)
  .handler(async ({ data }) => {
    try {
      await callRpc("portal_customer_record_view", data.token);
    } catch (e) {
      console.warn("[portal] record_view failed", (e as Error).message);
    }
    return { ok: true };
  });

export const getCustomerPortalJobs = createServerFn({ method: "POST" })
  .inputValidator(parseToken)
  .handler(async ({ data }) => (await callRpc("portal_customer_jobs", data.token)) as PortalJob[] | null);

export const getCustomerPortalQuotes = createServerFn({ method: "POST" })
  .inputValidator(parseToken)
  .handler(async ({ data }) => (await callRpc("portal_customer_quotes", data.token)) as PortalQuoteRow[] | null);

export const getCustomerPortalInvoices = createServerFn({ method: "POST" })
  .inputValidator(parseToken)
  .handler(async ({ data }) => (await callRpc("portal_customer_invoices", data.token)) as PortalInvoice[] | null);

// The job-photos bucket is private: the token-gated RPC decides which rows the
// customer may see, then we mint short-lived signed URLs for exactly those.
export const getCustomerPortalPhotos = createServerFn({ method: "POST" })
  .inputValidator(parseToken)
  .handler(async ({ data }) => {
    const { recordPortalAudit } = await import("./portal-audit.server");
    const { PORTAL_AUDIT_EVENTS } = await import("./portal-audit");
    let rows: PortalPhoto[];
    try {
      rows = ((await callRpc("portal_customer_photos", data.token)) as PortalPhoto[] | null) ?? [];
    } catch (e) {
      await recordPortalAudit({
        event: PORTAL_AUDIT_EVENTS.photosAccessed,
        token: data.token,
        outcome: "failure",
        detail: { reason: "rpc_rejected" },
      });
      throw e;
    }
    await recordPortalAudit({
      event: PORTAL_AUDIT_EVENTS.photosAccessed,
      token: data.token,
      outcome: "success",
      detail: { photo_count: rows.length },
    });
    if (!rows.length) return rows;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const paths = rows.map((r) => r.storage_path).filter(Boolean);
    const { data: signed } = await supabaseAdmin.storage
      .from("job-photos")
      .createSignedUrls(paths, 60);
    const map = new Map<string, string>();
    for (const entry of signed ?? []) {
      if (entry.path && entry.signedUrl) map.set(entry.path, entry.signedUrl);
    }
    return rows.map((r) => ({ ...r, signed_url: map.get(r.storage_path) ?? null }));
  });


export const getCustomerPortalDocuments = createServerFn({ method: "POST" })
  .inputValidator(parseToken)
  .handler(async ({ data }) => (await callRpc("portal_customer_documents", data.token)) as PortalDoc[] | null);

// Staff-only token rotation. The RPC is service-role only, so the caller's
// staff role is verified here before the privileged client is used.
export const rotateCustomerPortalToken = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: { customerId: string }) => ({ customerId: z.string().uuid().parse(raw.customerId) }))
  .handler(async ({ data, context }) => {
    const { data: staff, error: roleErr } = await context.supabase.rpc("is_staff", {
      _user_id: context.userId,
    });
    if (roleErr) throw roleErr;
    if (staff !== true) throw new Error("Forbidden — staff role required");

    const sb = await portalClient();
    const { data: token, error } = await sb.rpc("portal_customer_rotate_token" as never, {
      _customer_id: data.customerId,
      _actor: context.userId,
    } as never);
    if (error) throw new Error(error.message);
    return { token: token as unknown as string };
  });


// ----- Types ---------------------------------------------------------------

export type CustomerPortalHome = {
  customer: { id: string; name: string; address: string | null };
  properties: Array<{
    id: string;
    address_line1: string;
    suburb: string | null;
    state: string | null;
    postcode: string | null;
    is_primary: boolean;
    role: string | null;
  }>;
  counts: { jobs: number; quotes: number; invoices: number };
};

export type PortalJob = {
  id: string;
  title: string;
  category: string | null;
  description: string | null;
  status: string;
  portal_stage: string | null;
  scheduled_at: string | null;
  completed_at: string | null;
  address: string | null;
  created_at: string;
};

export type PortalQuoteRow = {
  id: string;
  number: string | null;
  title: string;
  status: string;
  total: number;
  valid_until: string | null;
  sent_at: string | null;
  accepted_at: string | null;
  declined_at: string | null;
  public_token: string | null;
  created_at: string;
};

export type PortalInvoice = {
  id: string;
  number: string | null;
  status: string;
  subtotal: number | null;
  tax: number | null;
  total: number;
  deposit_amount: number | null;
  deposit_paid_at: string | null;
  balance_due: number | null;
  due_date: string | null;
  paid_at: string | null;
  created_at: string;
};

export type PortalPhoto = {
  id: string;
  job_id: string;
  kind: string | null;
  storage_path: string;
  caption: string | null;
  created_at: string;
  job_title: string | null;
  signed_url?: string | null;
};

export type PortalDoc = {
  id: string;
  name: string;
  doc_type: string | null;
  storage_path: string;
  created_at: string;
  job_id: string | null;
};
