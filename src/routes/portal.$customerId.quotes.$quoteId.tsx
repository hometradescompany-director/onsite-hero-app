import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/features/auth/AuthProvider";
import {
  fetchQuoteFull,
  fetchComments,
  fetchActions,
  fetchVersions,
  postComment,
  postAction,
  setQuoteStatus,
  lineTotal,
  quoteTotal,
  fmtMoney,
  type FullQuote,
  type LineItemRow,
  type CommentRow,
  type ActionRow,
  type VersionRow,
  type Upgrade,
} from "@/lib/quotes-db";
import {
  Check, X, MessagesSquare, RotateCw, ChevronDown, ChevronUp, ShieldCheck,
  Award, Wrench, Sparkles, AlertCircle, History, Send,
} from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/portal/$customerId/quotes/$quoteId")({
  component: PortalQuoteDetail,
});

function PortalQuoteDetail() {
  const { customerId, quoteId } = Route.useParams();
  const { user } = useAuth();
  const [quote, setQuote] = useState<FullQuote | null>(null);
  const [comments, setComments] = useState<CommentRow[]>([]);
  const [actions, setActions] = useState<ActionRow[]>([]);
  const [versions, setVersions] = useState<VersionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [openItems, setOpenItems] = useState<Record<string, boolean>>({});
  const [selectedUpgrades, setSelectedUpgrades] = useState<Record<string, boolean>>({});
  const [actionModal, setActionModal] = useState<null | "renegotiate" | "request_changes" | "ask_question" | "reject">(null);
  const [actionText, setActionText] = useState("");

  const reload = async () => {
    setLoading(true);
    const [q, c, a, v] = await Promise.all([
      fetchQuoteFull(quoteId),
      fetchComments(quoteId),
      fetchActions(quoteId),
      fetchVersions(quoteId),
    ]);
    setQuote(q);
    setComments(c);
    setActions(a);
    setVersions(v);
    setLoading(false);
  };

  useEffect(() => { void reload(); /* eslint-disable-next-line */ }, [quoteId]);

  const total = useMemo(() => (quote ? quoteTotal(quote.line_items) : 0), [quote]);
  const upgradesTotal = useMemo(() => {
    if (!quote) return 0;
    let sum = 0;
    for (const li of quote.line_items) {
      const ups = (li.optional_upgrades as unknown as Upgrade[]) ?? [];
      for (const up of ups) if (selectedUpgrades[up.id]) sum += Number(up.price ?? 0);
    }
    return sum;
  }, [quote, selectedUpgrades]);

  if (loading) return <p className="text-sm text-muted-foreground">Loading quote…</p>;
  if (!quote) return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">Quote not found or you don't have access.</p>
      <Link to="/portal/$customerId/quotes" params={{ customerId }} className="text-sm text-primary underline">Back to quotes</Link>
    </div>
  );

  const isAccepted = quote.status === "accepted";
  const isDeclined = quote.status === "declined";

  const submitAction = async (kind: "renegotiate" | "request_changes" | "ask_question" | "reject") => {
    if (!user) return toast.error("Please sign in");
    if (!actionText.trim() && kind !== "reject") return toast.error("Please add a note");
    try {
      await postAction({
        quoteId,
        action: kind,
        reason: actionText.trim() || undefined,
        payload: kind === "renegotiate" ? { selectedUpgrades } : {},
        actorId: user.id,
        actorRole: "customer",
      });
      if (kind === "reject") await setQuoteStatus(quoteId, "declined");
      toast.success(kind === "reject" ? "Quote declined — thank you for the feedback." : "Sent to your trade team.");
      setActionModal(null); setActionText("");
      void reload();
    } catch (e: any) {
      toast.error(e.message ?? "Could not submit");
    }
  };

  const accept = async () => {
    if (!user) return toast.error("Please sign in");
    try {
      await postAction({
        quoteId, action: "accept",
        payload: { selectedUpgrades, upgradesTotal },
        actorId: user.id, actorRole: "customer",
      });
      await setQuoteStatus(quoteId, "accepted");
      toast.success("Accepted! We'll be in touch about deposit & scheduling.");
      void reload();
    } catch (e: any) {
      toast.error(e.message ?? "Could not accept");
    }
  };

  return (
    <div className="space-y-5">
      <Link to="/portal/$customerId/quotes" params={{ customerId }} className="text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1">← All quotes</Link>

      {/* Hero */}
      <header className="rounded-2xl bg-[var(--surface)] border border-border shadow-card p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">{quote.number} · {quote.category ?? "Project"}</p>
            <h1 className="text-2xl font-semibold mt-1">{quote.title}</h1>
            <p className="text-xs text-muted-foreground mt-1">For {quote.customer?.name} {quote.customer?.address ? `· ${quote.customer.address}` : ""}</p>
          </div>
          <StatusPill status={quote.status as string} />
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <div>
            <p className="text-[11px] text-muted-foreground uppercase tracking-wider">Project total</p>
            <p className="text-2xl font-semibold tabular-nums">{fmtMoney(total + upgradesTotal)}</p>
            {upgradesTotal > 0 && <p className="text-[11px] text-muted-foreground">includes {fmtMoney(upgradesTotal)} in selected upgrades</p>}
          </div>
          {quote.valid_until && (
            <div className="text-right">
              <p className="text-[11px] text-muted-foreground uppercase tracking-wider">Valid until</p>
              <p className="text-sm font-medium">{new Date(quote.valid_until).toLocaleDateString()}</p>
            </div>
          )}
        </div>
      </header>

      {/* Trust strip */}
      <TrustStrip />

      {/* Line items */}
      <section className="space-y-2">
        <h2 className="text-sm font-semibold px-1">What's included</h2>
        {quote.line_items.length === 0 && <p className="text-xs text-muted-foreground px-1">No line items yet.</p>}
        {quote.line_items.map((li) => (
          <LineItem
            key={li.id}
            li={li}
            open={!!openItems[li.id]}
            onToggle={() => setOpenItems((s) => ({ ...s, [li.id]: !s[li.id] }))}
            comments={comments.filter((c) => c.line_item_id === li.id)}
            onComment={async (body) => {
              if (!user) { toast.error("Please sign in"); return; }
              try {
                await postComment({
                  quoteId, lineItemId: li.id, body,
                  authorId: user.id, authorRole: "customer",
                });
                toast.success("Note sent");
                await reload();
              } catch (e: any) { toast.error(e.message ?? "Could not send"); }
            }}
            selectedUpgrades={selectedUpgrades}
            onToggleUpgrade={(id) => setSelectedUpgrades((s) => ({ ...s, [id]: !s[id] }))}
            disabled={isAccepted || isDeclined}
          />
        ))}
      </section>

      {/* Action bar */}
      {!isAccepted && !isDeclined && (
        <div className="sticky bottom-3 z-10">
          <div className="rounded-2xl bg-[var(--surface-elevated)] border border-border shadow-card p-3 space-y-2">
            <button onClick={accept} className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl gradient-primary text-primary-foreground text-sm font-semibold shadow-glow">
              <Check className="h-4 w-4" /> Accept quote
            </button>
            <div className="grid grid-cols-2 gap-2">
              <ActBtn icon={RotateCw} label="Renegotiate" onClick={() => setActionModal("renegotiate")} />
              <ActBtn icon={Wrench} label="Request changes" onClick={() => setActionModal("request_changes")} />
              <ActBtn icon={MessagesSquare} label="Ask a question" onClick={() => setActionModal("ask_question")} />
              <ActBtn icon={X} label="Decline" onClick={() => setActionModal("reject")} tone="destructive" />
            </div>
          </div>
        </div>
      )}

      {isAccepted && (
        <div className="rounded-2xl border border-[var(--success)]/30 bg-[var(--success)]/10 p-4 text-sm text-[var(--success)] flex items-center gap-2">
          <Check className="h-4 w-4" /> Accepted — your trade team will be in touch about deposit and scheduling.
        </div>
      )}
      {isDeclined && (
        <div className="rounded-2xl border border-border bg-muted p-4 text-sm text-muted-foreground">
          You declined this quote. <button className="underline" onClick={async () => { await setQuoteStatus(quoteId, "sent"); void reload(); }}>Reopen</button>
        </div>
      )}

      {/* History */}
      <section className="space-y-2">
        <h2 className="text-sm font-semibold px-1 inline-flex items-center gap-1.5"><History className="h-4 w-4" /> Activity & versions</h2>
        {versions.length > 0 && (
          <div className="rounded-xl border border-border bg-[var(--surface)] p-3 space-y-1.5">
            {versions.map((v) => (
              <div key={v.id} className="flex items-baseline gap-2 text-xs">
                <span className="font-semibold">V{v.version_number}</span>
                <span className="text-muted-foreground">{v.change_summary || "Revision"}</span>
                <span className="ml-auto text-muted-foreground">{new Date(v.created_at).toLocaleDateString()}</span>
              </div>
            ))}
          </div>
        )}
        <div className="rounded-xl border border-border bg-[var(--surface)] p-3 space-y-2">
          {actions.length === 0 && <p className="text-xs text-muted-foreground">No activity yet.</p>}
          {actions.map((a) => (
            <div key={a.id} className="text-xs">
              <span className="font-medium capitalize">{a.action.replace("_", " ")}</span>
              <span className="text-muted-foreground"> · {a.actor_role} · {new Date(a.created_at).toLocaleString()}</span>
              {a.reason && <p className="text-muted-foreground mt-0.5">"{a.reason}"</p>}
            </div>
          ))}
        </div>
      </section>

      {/* Action modal */}
      {actionModal && (
        <Modal onClose={() => { setActionModal(null); setActionText(""); }}>
          <h3 className="text-base font-semibold mb-1">
            {actionModal === "renegotiate" && "Renegotiate this quote"}
            {actionModal === "request_changes" && "Request changes"}
            {actionModal === "ask_question" && "Ask a question"}
            {actionModal === "reject" && "Decline this quote"}
          </h3>
          <p className="text-xs text-muted-foreground mb-3">
            {actionModal === "renegotiate" && "Tell us what you'd like to adjust — cheaper materials, staging the work, removing items, or different finishes."}
            {actionModal === "request_changes" && "Describe the changes you'd like before accepting."}
            {actionModal === "ask_question" && "Send a question to your trade team."}
            {actionModal === "reject" && "Optional: let us know why so we can do better next time."}
          </p>
          <textarea
            value={actionText}
            onChange={(e) => setActionText(e.target.value)}
            rows={4}
            placeholder={actionModal === "reject" ? "Optional feedback…" : "Your message…"}
            className="w-full px-3 py-2 rounded-xl bg-input border border-border text-sm"
          />
          <div className="flex gap-2 mt-3">
            <button onClick={() => { setActionModal(null); setActionText(""); }} className="flex-1 py-2.5 rounded-xl border border-border text-sm">Cancel</button>
            <button
              onClick={() => submitAction(actionModal)}
              className={`flex-1 py-2.5 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 ${actionModal === "reject" ? "bg-destructive text-destructive-foreground" : "gradient-primary text-primary-foreground"}`}
            >
              <Send className="h-4 w-4" /> Send
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function StatusPill({ status }: { status: string }) {
  const map: Record<string, string> = {
    draft: "bg-muted text-muted-foreground",
    sent: "bg-[var(--primary)]/15 text-[var(--primary)]",
    accepted: "bg-[var(--success)]/15 text-[var(--success)]",
    declined: "bg-destructive/15 text-destructive",
    expired: "bg-muted text-muted-foreground",
  };
  return <span className={`text-[11px] font-medium px-2 py-1 rounded-full ${map[status] ?? "bg-muted"}`}>{status}</span>;
}

function TrustStrip() {
  const items = [
    { icon: ShieldCheck, label: "Workmanship guarantee" },
    { icon: Award, label: "Licensed & insured" },
    { icon: Wrench, label: "Standardised SOPs" },
  ];
  return (
    <div className="grid grid-cols-3 gap-2">
      {items.map((it) => (
        <div key={it.label} className="rounded-xl border border-border bg-[var(--surface)] p-2.5 text-center">
          <it.icon className="h-4 w-4 mx-auto text-primary" />
          <p className="text-[10px] mt-1 text-muted-foreground leading-tight">{it.label}</p>
        </div>
      ))}
    </div>
  );
}

function ActBtn({ icon: Icon, label, onClick, tone }: { icon: any; label: string; onClick: () => void; tone?: "destructive" }) {
  return (
    <button
      onClick={onClick}
      className={`inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl border text-xs font-semibold ${
        tone === "destructive"
          ? "border-destructive/40 text-destructive hover:bg-destructive/10"
          : "border-border bg-background hover:bg-muted"
      }`}
    >
      <Icon className="h-3.5 w-3.5" /> {label}
    </button>
  );
}

function Modal({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4 bg-black/40" onClick={onClose}>
      <div className="w-full max-w-sm rounded-2xl bg-[var(--surface)] border border-border shadow-card p-4" onClick={(e) => e.stopPropagation()}>
        {children}
      </div>
    </div>
  );
}

function LineItem({
  li, open, onToggle, comments, onComment, selectedUpgrades, onToggleUpgrade, disabled,
}: {
  li: LineItemRow;
  open: boolean;
  onToggle: () => void;
  comments: CommentRow[];
  onComment: (body: string) => Promise<void> | void;
  selectedUpgrades: Record<string, boolean>;
  onToggleUpgrade: (id: string) => void;
  disabled: boolean;
}) {
  const [draft, setDraft] = useState("");
  const upgrades = (li.optional_upgrades as unknown as Upgrade[]) ?? [];
  const materials = (li.materials as unknown as { name: string; brand?: string }[]) ?? [];
  const sop = (li.sop_included as string[]) ?? [];

  return (
    <article className="rounded-2xl bg-[var(--surface)] border border-border shadow-card overflow-hidden">
      <button onClick={onToggle} className="w-full flex items-start justify-between gap-3 p-4 text-left">
        <div className="min-w-0">
          <p className="text-sm font-semibold">{li.description}</p>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            {Number(li.quantity)} × {fmtMoney(Number(li.unit_price))}
            {comments.length > 0 && <> · {comments.length} note{comments.length > 1 ? "s" : ""}</>}
          </p>
        </div>
        <div className="text-right shrink-0">
          <p className="text-sm font-semibold tabular-nums">{fmtMoney(lineTotal(li))}</p>
          <span className="text-[11px] text-muted-foreground inline-flex items-center gap-1">
            {open ? <>Hide <ChevronUp className="h-3 w-3" /></> : <>Details <ChevronDown className="h-3 w-3" /></>}
          </span>
        </div>
      </button>

      {open && (
        <div className="px-4 pb-4 space-y-4 border-t border-border pt-3">
          {sop.length > 0 && (
            <SopBlock title="Included works" icon={Check}>
              <ul className="space-y-1">
                {sop.map((s, i) => (
                  <li key={i} className="text-xs flex gap-2"><Check className="h-3 w-3 mt-0.5 text-primary shrink-0" /><span>{s}</span></li>
                ))}
              </ul>
            </SopBlock>
          )}

          {li.workmanship_standards && (
            <SopBlock title="Workmanship standards" icon={Award}>
              <p className="text-xs leading-relaxed text-muted-foreground whitespace-pre-wrap">{li.workmanship_standards}</p>
            </SopBlock>
          )}

          {li.why_it_matters && (
            <SopBlock title="Why this matters" icon={AlertCircle}>
              <p className="text-xs leading-relaxed text-muted-foreground whitespace-pre-wrap">{li.why_it_matters}</p>
            </SopBlock>
          )}

          {materials.length > 0 && (
            <SopBlock title="Materials" icon={Wrench}>
              <ul className="text-xs space-y-1">
                {materials.map((m, i) => (
                  <li key={i} className="text-muted-foreground">• {m.name}{m.brand ? ` — ${m.brand}` : ""}</li>
                ))}
              </ul>
            </SopBlock>
          )}

          {upgrades.length > 0 && (
            <SopBlock title="Optional upgrades" icon={Sparkles}>
              <div className="space-y-2">
                {upgrades.map((up) => {
                  const checked = !!selectedUpgrades[up.id];
                  return (
                    <label key={up.id} className={`flex items-start gap-2 p-2.5 rounded-xl border cursor-pointer ${checked ? "border-primary bg-primary/5" : "border-border"}`}>
                      <input type="checkbox" checked={checked} onChange={() => onToggleUpgrade(up.id)} disabled={disabled} className="mt-0.5 accent-primary" />
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-medium">{up.label}</p>
                        {up.description && <p className="text-[11px] text-muted-foreground mt-0.5">{up.description}</p>}
                      </div>
                      <p className="text-xs font-semibold tabular-nums">+{fmtMoney(Number(up.price))}</p>
                    </label>
                  );
                })}
              </div>
            </SopBlock>
          )}

          {li.warranty_note && (
            <SopBlock title="Warranty" icon={ShieldCheck}>
              <p className="text-xs leading-relaxed text-muted-foreground whitespace-pre-wrap">{li.warranty_note}</p>
            </SopBlock>
          )}

          {/* Comments */}
          <SopBlock title={`Notes & questions (${comments.length})`} icon={MessagesSquare}>
            <div className="space-y-2">
              {comments.map((c) => (
                <div key={c.id} className={`rounded-xl p-2.5 text-xs ${c.author_role === "customer" ? "bg-primary/10 border border-primary/20" : "bg-muted border border-border"}`}>
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-0.5">{c.author_role === "customer" ? "You" : "Trade team"} · {new Date(c.created_at).toLocaleString()}</p>
                  <p className="whitespace-pre-wrap">{c.body}</p>
                </div>
              ))}
              {!disabled && (
                <div className="flex gap-2">
                  <input
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder="Ask about this line item…"
                    className="flex-1 px-3 py-2 rounded-xl bg-input border border-border text-xs"
                  />
                  <button
                    onClick={async () => {
                      if (!draft.trim()) return;
                      await onComment(draft.trim());
                      setDraft("");
                    }}
                    className="px-3 rounded-xl gradient-primary text-primary-foreground text-xs font-semibold inline-flex items-center gap-1"
                  >
                    <Send className="h-3 w-3" /> Send
                  </button>
                </div>
              )}
            </div>
          </SopBlock>
        </div>
      )}
    </article>
  );
}

function SopBlock({ title, icon: Icon, children }: { title: string; icon: any; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-[11px] uppercase tracking-wider text-muted-foreground mb-1.5 inline-flex items-center gap-1.5"><Icon className="h-3 w-3" /> {title}</p>
      {children}
    </div>
  );
}
