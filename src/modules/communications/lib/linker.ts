// Heuristic evidence linker.
//
// For one communication row, look at all of the customer's quotes,
// invoices, jobs, documents and photos and produce candidate links
// using two signals:
//   1) explicit reference — message body contains a quote/invoice
//      number (case-insensitive). Confidence 0.95.
//   2) time + keyword proximity — message timestamp within N hours
//      of the record's creation/issue, weighted by keyword presence
//      ("deposit", "invoice", "quote", "photo", "receipt"). Up to
//      0.7 confidence.
//
// Links are inserted into communication_links with ON CONFLICT DO NOTHING.
// Returns the number of new links created.

const WINDOW_HOURS = 48;
const KEYWORD_WEIGHTS: Record<string, { kinds: string[]; w: number }> = {
  quote:    { kinds: ["quote"],    w: 0.25 },
  quoted:   { kinds: ["quote"],    w: 0.20 },
  invoice:  { kinds: ["invoice"],  w: 0.25 },
  invoiced: { kinds: ["invoice"],  w: 0.20 },
  deposit:  { kinds: ["invoice","payment"], w: 0.30 },
  paid:     { kinds: ["invoice","payment"], w: 0.25 },
  payment:  { kinds: ["invoice","payment"], w: 0.20 },
  receipt:  { kinds: ["document"], w: 0.15 },
  photo:    { kinds: ["photo"],    w: 0.25 },
  pic:      { kinds: ["photo"],    w: 0.20 },
  picture:  { kinds: ["photo"],    w: 0.20 },
  before:   { kinds: ["photo"],    w: 0.10 },
  after:    { kinds: ["photo"],    w: 0.10 },
  finished: { kinds: ["photo","job"], w: 0.10 },
  job:      { kinds: ["job"],      w: 0.15 },
};

type CommRow = { id: string; occurred_at: string; body: string | null };

export async function linkCommunicationToEvidence(
  supabase: any, customerId: string, comm: CommRow,
): Promise<number> {
  const body = (comm.body ?? "").toLowerCase();
  const ts = new Date(comm.occurred_at).getTime();
  const windowMs = WINDOW_HOURS * 3600 * 1000;
  const since = new Date(ts - windowMs).toISOString();
  const until = new Date(ts + windowMs).toISOString();

  const [qRes, iRes, jRes, dRes, pRes] = await Promise.all([
    supabase.from("quotes").select("id,number,created_at,accepted_at,total").eq("customer_id", customerId),
    supabase.from("invoices").select("id,number,created_at,paid_at,total").eq("customer_id", customerId),
    supabase.from("jobs").select("id,title,created_at,scheduled_for,completed_at").eq("customer_id", customerId),
    supabase.from("document_uploads").select("id,doc_number,created_at,doc_date,kind").eq("customer_id", customerId),
    supabase.from("job_photos").select("id,job_id,created_at").gte("created_at", since).lte("created_at", until),
  ]);

  type Candidate = { target_kind: string; target_id: string; confidence: number; reason: string };
  const candidates: Candidate[] = [];

  // Keyword score for time-windowed records.
  const keywordScore = (kind: string): number => {
    let s = 0;
    for (const [kw, def] of Object.entries(KEYWORD_WEIGHTS)) {
      if (def.kinds.includes(kind) && body.includes(kw)) s += def.w;
    }
    return Math.min(s, 0.5);
  };

  const pushTimeBased = (kind: string, rows: any[], dateField: (r: any) => string | null) => {
    const kwBoost = keywordScore(kind);
    if (kwBoost <= 0) return;
    for (const r of rows ?? []) {
      const d = dateField(r);
      if (!d) continue;
      const delta = Math.abs(new Date(d).getTime() - ts);
      if (delta > windowMs) continue;
      const proximity = 1 - delta / windowMs; // 0..1
      const conf = Math.min(0.7, 0.2 * proximity + kwBoost);
      candidates.push({ target_kind: kind, target_id: r.id, confidence: conf, reason: "time+keyword" });
    }
  };

  // 1) Explicit number references — strong signal.
  for (const q of qRes.data ?? []) {
    if (q.number && body.includes(String(q.number).toLowerCase())) {
      candidates.push({ target_kind: "quote", target_id: q.id, confidence: 0.95, reason: "explicit_number" });
    }
  }
  for (const inv of iRes.data ?? []) {
    if (inv.number && body.includes(String(inv.number).toLowerCase())) {
      candidates.push({ target_kind: "invoice", target_id: inv.id, confidence: 0.95, reason: "explicit_number" });
    }
  }

  // 2) Time + keyword proximity.
  pushTimeBased("quote",   qRes.data ?? [], (r) => r.accepted_at ?? r.created_at);
  pushTimeBased("invoice", iRes.data ?? [], (r) => r.paid_at ?? r.created_at);
  pushTimeBased("job",     jRes.data ?? [], (r) => r.completed_at ?? r.scheduled_for ?? r.created_at);
  pushTimeBased("document",dRes.data ?? [], (r) => r.doc_date ?? r.created_at);
  pushTimeBased("photo",   pRes.data ?? [], (r) => r.created_at);

  if (!candidates.length) return 0;

  // Collapse duplicates to highest confidence.
  const best = new Map<string, Candidate>();
  for (const c of candidates) {
    const k = `${c.target_kind}:${c.target_id}`;
    const prev = best.get(k);
    if (!prev || c.confidence > prev.confidence) best.set(k, c);
  }

  const rows = Array.from(best.values()).map((c) => ({
    communication_id: comm.id,
    target_kind: c.target_kind,
    target_id: c.target_id,
    confidence: c.confidence,
    reason: c.reason,
  }));
  const { data: ins, error } = await supabase
    .from("communication_links")
    .upsert(rows, { onConflict: "communication_id,target_kind,target_id", ignoreDuplicates: true })
    .select("id");
  if (error) return 0;
  return ins?.length ?? 0;
}
