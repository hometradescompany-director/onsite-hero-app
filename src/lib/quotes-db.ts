// Typed helpers around the supabase browser client for DB-backed quotes.
// RLS does the access control — these are thin wrappers callers can use from
// both the customer portal and staff app.
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type QuoteRow = Database["public"]["Tables"]["quotes"]["Row"];
export type LineItemRow = Database["public"]["Tables"]["quote_line_items"]["Row"];
export type CommentRow = Database["public"]["Tables"]["line_item_comments"]["Row"];
export type ActionRow = Database["public"]["Tables"]["quote_actions"]["Row"];
export type VersionRow = Database["public"]["Tables"]["quote_versions"]["Row"];

export type Material = { name: string; brand?: string };
export type Upgrade = { id: string; label: string; price: number; description?: string };
export type Media = { url: string; caption?: string; kind?: "image" | "video" };

export type FullQuote = QuoteRow & {
  line_items: LineItemRow[];
  customer: { id: string; name: string; address: string | null } | null;
};

export async function fetchQuoteFull(quoteId: string): Promise<FullQuote | null> {
  const { data: q, error } = await supabase
    .from("quotes")
    .select("*, customer:customers(id,name,address)")
    .eq("id", quoteId)
    .maybeSingle();
  if (error) throw error;
  if (!q) return null;
  const { data: items, error: liErr } = await supabase
    .from("quote_line_items")
    .select("*")
    .eq("quote_id", quoteId)
    .order("position", { ascending: true });
  if (liErr) throw liErr;
  return { ...(q as QuoteRow), line_items: items ?? [], customer: (q as any).customer ?? null };
}

export async function listQuotesForCustomer(customerId: string) {
  const { data, error } = await supabase
    .from("quotes")
    .select("*")
    .eq("customer_id", customerId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function listAllQuotesForStaff() {
  const { data, error } = await supabase
    .from("quotes")
    .select("*, customer:customers(id,name)")
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw error;
  return data ?? [];
}

export async function fetchComments(quoteId: string) {
  const { data, error } = await supabase
    .from("line_item_comments")
    .select("*")
    .eq("quote_id", quoteId)
    .order("created_at", { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export async function fetchActions(quoteId: string) {
  const { data, error } = await supabase
    .from("quote_actions")
    .select("*")
    .eq("quote_id", quoteId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function fetchVersions(quoteId: string) {
  const { data, error } = await supabase
    .from("quote_versions")
    .select("*")
    .eq("quote_id", quoteId)
    .order("version_number", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function postComment(args: {
  quoteId: string;
  lineItemId: string;
  body: string;
  authorId: string;
  authorRole: "customer" | "tradie" | "admin";
}) {
  const { error } = await supabase.from("line_item_comments").insert({
    quote_id: args.quoteId,
    line_item_id: args.lineItemId,
    body: args.body,
    author_id: args.authorId,
    author_role: args.authorRole,
  });
  if (error) throw error;
}

export async function postAction(args: {
  quoteId: string;
  action: "accept" | "reject" | "renegotiate" | "request_changes" | "ask_question" | "revision_published";
  reason?: string;
  payload?: Record<string, unknown>;
  actorId: string;
  actorRole: "customer" | "tradie" | "admin";
}) {
  const { error } = await supabase.from("quote_actions").insert({
    quote_id: args.quoteId,
    action: args.action,
    reason: args.reason,
    payload: (args.payload ?? {}) as any,
    actor_id: args.actorId,
    actor_role: args.actorRole,
  });
  if (error) throw error;
}

export async function setQuoteStatus(quoteId: string, status: "draft" | "sent" | "accepted" | "declined" | "expired") {
  const patch: Partial<QuoteRow> = { status: status as any };
  if (status === "accepted") (patch as any).accepted_at = new Date().toISOString();
  const { error } = await supabase.from("quotes").update(patch).eq("id", quoteId);
  if (error) throw error;
}

export async function updateLineItem(id: string, patch: Partial<LineItemRow>) {
  const { error } = await supabase.from("quote_line_items").update(patch as any).eq("id", id);
  if (error) throw error;
}

export async function publishVersionSnapshot(args: {
  quoteId: string;
  changeSummary: string;
  createdBy: string;
}) {
  const full = await fetchQuoteFull(args.quoteId);
  if (!full) throw new Error("Quote not found");
  const { data: existing } = await supabase
    .from("quote_versions")
    .select("version_number")
    .eq("quote_id", args.quoteId)
    .order("version_number", { ascending: false })
    .limit(1);
  const next = ((existing?.[0]?.version_number as number | undefined) ?? 0) + 1;
  const { error } = await supabase.from("quote_versions").insert({
    quote_id: args.quoteId,
    version_number: next,
    change_summary: args.changeSummary,
    snapshot: full as any,
    created_by: args.createdBy,
  });
  if (error) throw error;
  await postAction({
    quoteId: args.quoteId,
    action: "revision_published",
    reason: args.changeSummary,
    actorId: args.createdBy,
    actorRole: "admin",
    payload: { version: next },
  });
  return next;
}

export function lineTotal(li: Pick<LineItemRow, "quantity" | "unit_price">) {
  return Number(li.quantity ?? 0) * Number(li.unit_price ?? 0);
}

export function quoteTotal(items: LineItemRow[]) {
  return items.reduce((a, l) => a + lineTotal(l), 0);
}

export function fmtMoney(n: number) {
  return new Intl.NumberFormat(undefined, { style: "currency", currency: "AUD", maximumFractionDigits: 0 }).format(n);
}
