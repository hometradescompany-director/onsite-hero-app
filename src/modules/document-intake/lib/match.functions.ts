// Score-based matching for a pending document_upload. Returns:
//  - customer candidates (name / email / phone / address scored)
//  - property candidates (= distinct addresses for customer; treated as
//    addresses since there is no dedicated `properties` table yet)
//  - job candidates (within matched customers, scored by title/address/doc#)
//  - supplier candidate (normalized name match)
//  - duplicate warnings (quote/invoice by number+customer+total;
//    documents by vendor+doc_number)
//
// Read-only — never mutates. UI calls this on the review screen.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { ExtractedPayload } from "../types";

function norm(s?: string | null) {
  return (s ?? "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}
function digits(s?: string | null) {
  return (s ?? "").replace(/\D+/g, "");
}
function tokens(s?: string | null) {
  return new Set(norm(s).split(" ").filter(Boolean));
}
function jaccard(a: Set<string>, b: Set<string>) {
  if (!a.size || !b.size) return 0;
  let inter = 0;
  a.forEach((t) => { if (b.has(t)) inter++; });
  return inter / (a.size + b.size - inter);
}

export interface CustomerCandidate {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  score: number;        // 0..1
  reasons: string[];
}
export interface JobCandidate {
  id: string;
  title: string;
  address: string | null;
  status: string;
  score: number;
  reasons: string[];
}
export interface DuplicateWarning {
  kind: "quote" | "invoice" | "document";
  id: string;
  label: string;
  reason: string;
}
export interface MatchResult {
  customers: CustomerCandidate[];
  jobs: JobCandidate[];
  supplier: { id: string; name: string } | null;
  duplicates: DuplicateWarning[];
}

export const findMatches = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { documentId: string }) => d)
  .handler(async ({ data, context }): Promise<MatchResult> => {
    const { supabase } = context;
    const { data: doc, error } = await supabase
      .from("document_uploads")
      .select("id,extracted,vendor_name,doc_number,total_amount,customer_id")
      .eq("id", data.documentId)
      .maybeSingle();
    if (error || !doc) throw new Error("Document not found");
    const p: ExtractedPayload = (doc.extracted ?? {}) as any;

    const nameTokens = tokens(p.customer_name);
    const emailLc = p.customer_email?.toLowerCase().trim() ?? null;
    const phoneD = digits(p.customer_phone);
    const addrTokens = tokens(p.customer_address ?? p.job_address);

    // Customer candidates — pull a small superset, score in JS.
    const ors: string[] = [];
    if (p.customer_name) {
      const first = p.customer_name.split(/\s+/)[0];
      if (first) ors.push(`name.ilike.%${first}%`);
    }
    if (emailLc) ors.push(`email.ilike.%${emailLc}%`);
    if (phoneD && phoneD.length >= 6) ors.push(`phone.ilike.%${phoneD.slice(-6)}%`);
    if (p.customer_address) {
      const segs = p.customer_address.split(/[,\s]+/).filter((s) => s.length >= 4);
      if (segs[0]) ors.push(`address.ilike.%${segs[0]}%`);
    }

    let rows: any[] = [];
    if (ors.length) {
      const { data: r } = await supabase
        .from("customers")
        .select("id,name,email,phone,address")
        .or(ors.join(","))
        .limit(25);
      rows = r ?? [];
    }

    const customers: CustomerCandidate[] = rows.map((c) => {
      const reasons: string[] = [];
      let score = 0;
      const nJ = jaccard(nameTokens, tokens(c.name));
      if (nJ > 0) { score += nJ * 0.45; reasons.push(`name ${(nJ * 100).toFixed(0)}%`); }
      if (emailLc && c.email && c.email.toLowerCase().trim() === emailLc) {
        score += 0.45; reasons.push("email exact");
      }
      if (phoneD && c.phone && digits(c.phone).endsWith(phoneD.slice(-7))) {
        score += 0.35; reasons.push("phone match");
      }
      const aJ = jaccard(addrTokens, tokens(c.address));
      if (aJ > 0) { score += aJ * 0.25; reasons.push(`address ${(aJ * 100).toFixed(0)}%`); }
      return { id: c.id, name: c.name, email: c.email, phone: c.phone, address: c.address,
        score: Math.min(1, score), reasons };
    })
    .filter((c) => c.score >= 0.2)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);

    // Job candidates within the top customer (if any).
    let jobs: JobCandidate[] = [];
    const topCust = customers[0];
    if (topCust) {
      const { data: jr } = await supabase
        .from("jobs")
        .select("id,title,address,status")
        .eq("customer_id", topCust.id)
        .order("created_at", { ascending: false })
        .limit(20);
      const descTokens = tokens(p.job_description ?? p.notes);
      const jAddrTokens = tokens(p.job_address ?? p.customer_address);
      jobs = (jr ?? []).map((j) => {
        const reasons: string[] = [];
        let score = 0;
        const tJ = jaccard(descTokens, tokens(j.title));
        if (tJ > 0) { score += tJ * 0.5; reasons.push(`title ${(tJ * 100).toFixed(0)}%`); }
        const aJ = jaccard(jAddrTokens, tokens(j.address));
        if (aJ > 0) { score += aJ * 0.5; reasons.push(`address ${(aJ * 100).toFixed(0)}%`); }
        return { id: j.id, title: j.title, address: j.address, status: j.status, score, reasons };
      })
      .filter((j) => j.score >= 0.2)
      .sort((a, b) => b.score - a.score)
      .slice(0, 5);
    }

    // Supplier — exact normalized match.
    let supplier: MatchResult["supplier"] = null;
    if (p.vendor_name) {
      const { data: sup } = await supabase
        .from("suppliers")
        .select("id,name")
        .eq("normalized_name", norm(p.vendor_name))
        .maybeSingle();
      if (sup) supplier = { id: sup.id, name: sup.name };
    }

    // Duplicates
    const duplicates: DuplicateWarning[] = [];
    const total = doc.total_amount ?? p.total_amount ?? null;
    const number = doc.doc_number ?? p.doc_number ?? null;

    if (number && topCust) {
      const { data: dupQ } = await supabase
        .from("quotes")
        .select("id,number,total")
        .eq("customer_id", topCust.id)
        .eq("number", number)
        .limit(1);
      dupQ?.forEach((q) => duplicates.push({
        kind: "quote", id: q.id, label: q.number,
        reason: `Existing quote ${q.number} for ${topCust.name}`,
      }));
      const { data: dupI } = await supabase
        .from("invoices")
        .select("id,number,total")
        .eq("customer_id", topCust.id)
        .eq("number", number)
        .limit(1);
      dupI?.forEach((i) => duplicates.push({
        kind: "invoice", id: i.id, label: i.number,
        reason: `Existing invoice ${i.number} for ${topCust.name}`,
      }));
    }

    if (number && (p.vendor_name || doc.vendor_name)) {
      const vName = (p.vendor_name ?? doc.vendor_name)!;
      const { data: dupD } = await supabase
        .from("document_uploads")
        .select("id,original_filename,doc_number,vendor_name")
        .eq("vendor_name", vName)
        .eq("doc_number", number)
        .neq("id", doc.id)
        .limit(3);
      dupD?.forEach((d) => duplicates.push({
        kind: "document", id: d.id,
        label: d.original_filename ?? d.doc_number ?? "Document",
        reason: `Already imported ${vName} ${number}`,
      }));
    }

    if (total != null && topCust) {
      const { data: tDup } = await supabase
        .from("invoices")
        .select("id,number,total")
        .eq("customer_id", topCust.id)
        .eq("total", total)
        .limit(3);
      tDup?.forEach((i) => {
        if (duplicates.find((d) => d.id === i.id)) return;
        duplicates.push({
          kind: "invoice", id: i.id, label: i.number,
          reason: `Invoice ${i.number} has the same total ($${total})`,
        });
      });
    }

    return { customers, jobs, supplier, duplicates };
  });
