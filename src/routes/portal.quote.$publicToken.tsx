// Customer-facing interactive quote portal.
// The URL uses an opaque public_token — internal IDs are never exposed.
// All reads and writes go through SECURITY DEFINER RPCs wrapped by server fns.
import { createFileRoute, notFound, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMemo, useState } from "react";
import { useSuspenseQuery, useMutation, useQueryClient, queryOptions } from "@tanstack/react-query";
import {
  getPortalQuote, updatePortalSelection, requestPortalChanges,
  issuePortalOtp, acceptPortalQuote, declinePortalQuote,
  type PortalQuotePayload, type PortalInstance, type PortalOptionGroup,
} from "@/modules/customer-portal/lib/quote-portal.functions";
import { HtcCard, SectionHeader } from "@/components/htc";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { CheckCircle2, MessageSquare, XCircle, Shield, Sparkles, MapPin, FileText, CreditCard, Lock } from "lucide-react";
import { cn } from "@/lib/utils";

const portalQuery = (token: string) =>
  queryOptions({
    queryKey: ["portal-quote", token],
    queryFn: () => getPortalQuote({ data: { token } }),
  });

export const Route = createFileRoute("/portal/quote/$publicToken")({
  ssr: false,
  loader: async ({ params, context }) => {
    const data = await (context as { queryClient: import("@tanstack/react-query").QueryClient })
      .queryClient.ensureQueryData(portalQuery(params.publicToken));
    if (!data) throw notFound();
    return null;
  },
  head: () => ({
    meta: [
      { title: "Your quote" },
      { name: "robots", content: "noindex,nofollow" },
      { name: "description", content: "Review and confirm your quote." },
    ],
  }),
  component: PortalQuotePage,
  notFoundComponent: () => (
    <div className="min-h-screen grid place-items-center bg-background text-foreground p-6">
      <div className="text-center max-w-md">
        <h1 className="text-2xl font-semibold mb-2">Quote unavailable</h1>
        <p className="text-sm text-muted-foreground">
          This link may have expired or been superseded. Please contact the sender for an updated quote.
        </p>
      </div>
    </div>
  ),
  errorComponent: ({ error }) => (
    <div className="min-h-screen grid place-items-center bg-background text-foreground p-6">
      <div className="text-center max-w-md">
        <h1 className="text-2xl font-semibold mb-2">Something went wrong</h1>
        <p className="text-sm text-muted-foreground">{error.message}</p>
      </div>
    </div>
  ),
});

const fmt = (n: number) =>
  new Intl.NumberFormat("en-AU", { style: "currency", currency: "AUD", maximumFractionDigits: 0 }).format(n ?? 0);

function PortalQuotePage() {
  const { publicToken } = Route.useParams();
  const { data } = useSuspenseQuery(portalQuery(publicToken));
  const payload = data as PortalQuotePayload;
  const qc = useQueryClient();
  const router = useRouter();

  const locked = ["accepted", "declined", "superseded", "expired"].includes(payload.quote.status);

  const [changeOpen, setChangeOpen] = useState(false);
  const [acceptOpen, setAcceptOpen] = useState(false);
  const [declineOpen, setDeclineOpen] = useState(false);

  const updateFn = useServerFn(updatePortalSelection);
  const updateMut = useMutation({
    mutationFn: async (v: { instanceId: string; optionGroupId: string; optionId: string }) =>
      updateFn({ data: { token: publicToken, ...v } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["portal-quote", publicToken] }),
  });

  const liveTotal = useMemo(() => {
    let t = payload.quote.subtotal ?? 0;
    // Best-effort live delta preview from selections vs defaults.
    for (const inst of payload.instances) {
      for (const g of inst.groups) {
        const picked = inst.selections.find((s) => s.option_group_id === g.id);
        if (!picked) continue;
        const opt = g.options.find((o) => o.id === picked.option_id);
        if (opt && !opt.is_default) t += Number(opt.price_delta ?? 0);
      }
    }
    return t;
  }, [payload]);

  const gst = liveTotal * Number(payload.quote.gst_rate ?? 0.1);
  const total = liveTotal + gst;
  const deposit = payload.quote.deposit_amount || total * (Number(payload.quote.deposit_pct ?? 0) / 100);

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Hero */}
      <div className="relative border-b border-border bg-gradient-to-b from-primary/10 via-background to-background">
        <div className="max-w-5xl mx-auto px-5 pt-12 pb-8">
          <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.18em] text-muted-foreground mb-3">
            <Shield className="h-3.5 w-3.5" /> Secure quote portal
          </div>
          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight">{payload.quote.title}</h1>
          <p className="text-sm text-muted-foreground mt-1">Quote {payload.quote.number}</p>

          <div className="mt-6 grid sm:grid-cols-2 gap-3">
            {payload.customer && (
              <HtcCard variant="glass" className="p-4">
                <p className="text-[10px] uppercase tracking-widest text-muted-foreground">Prepared for</p>
                <p className="text-sm font-semibold mt-1">{payload.customer.name}</p>
                {payload.customer.address && (
                  <p className="text-xs text-muted-foreground mt-0.5">{payload.customer.address}</p>
                )}
              </HtcCard>
            )}
            {payload.property && (
              <HtcCard variant="glass" className="p-4">
                <p className="text-[10px] uppercase tracking-widest text-muted-foreground flex items-center gap-1">
                  <MapPin className="h-3 w-3" /> Property
                </p>
                <p className="text-sm font-semibold mt-1">{payload.property.address_line1}</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {[payload.property.suburb, payload.property.state, payload.property.postcode].filter(Boolean).join(" ")}
                </p>
              </HtcCard>
            )}
          </div>

          {locked && (
            <div className="mt-6 rounded-xl border border-border bg-secondary/40 p-4 flex items-center gap-3">
              <Lock className="h-5 w-5 text-muted-foreground" />
              <div>
                <p className="text-sm font-semibold capitalize">Quote {payload.quote.status}</p>
                <p className="text-xs text-muted-foreground">
                  This quote is locked. Contact us for a revision.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-5 py-8 grid lg:grid-cols-[1fr_320px] gap-6">
        {/* Modules */}
        <div className="space-y-6 min-w-0">
          <div>
            <SectionHeader eyebrow="Your build" title="Included modules" live />
            <div className="space-y-3">
              {payload.instances.length === 0 && (
                <HtcCard className="p-6 text-center text-sm text-muted-foreground">
                  No modules attached yet.
                </HtcCard>
              )}
              {payload.instances.map((inst) => (
                <InstanceCard
                  key={inst.id}
                  instance={inst}
                  locked={locked}
                  onSelect={(g, opt) =>
                    updateMut.mutate({ instanceId: inst.id, optionGroupId: g.id, optionId: opt })
                  }
                />
              ))}
            </div>
          </div>

          {payload.quote.whats_included && (
            <Section title="What's included" body={payload.quote.whats_included} icon={<Sparkles className="h-4 w-4" />} />
          )}
          {payload.quote.warranty && (
            <Section title="Warranty" body={payload.quote.warranty} icon={<Shield className="h-4 w-4" />} />
          )}
          {payload.quote.conditions && (
            <Section title="Terms & conditions" body={payload.quote.conditions} icon={<FileText className="h-4 w-4" />} />
          )}

          {/* Finance placeholder */}
          <HtcCard variant="elevated" className="p-5">
            <div className="flex items-center gap-2 mb-3">
              <CreditCard className="h-4 w-4 text-primary" />
              <p className="text-sm font-semibold">Payment options</p>
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground ml-auto">Coming soon</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {["Pay deposit", "Pay in full", "Payment plan", "BNPL"].map((label) => (
                <button
                  key={label}
                  disabled
                  title="Available soon"
                  className="py-3 rounded-xl border border-border text-sm text-muted-foreground bg-secondary/30 cursor-not-allowed"
                >
                  {label}
                </button>
              ))}
            </div>
          </HtcCard>
        </div>

        {/* Sticky action rail */}
        <div className="lg:sticky lg:top-4 lg:self-start space-y-3">
          <HtcCard variant="elevated" className="p-5">
            <p className="text-[10px] uppercase tracking-widest text-muted-foreground">Live total</p>
            <div className="mt-1 space-y-1.5">
              <Row label="Subtotal" value={fmt(liveTotal)} />
              <Row label={`GST (${Math.round(Number(payload.quote.gst_rate) * 100)}%)`} value={fmt(gst)} />
              <div className="h-px bg-border my-2" />
              <div className="flex items-baseline justify-between">
                <span className="text-sm font-semibold">Total</span>
                <span className="text-2xl font-bold tracking-tight">{fmt(total)}</span>
              </div>
              {deposit > 0 && <Row label="Deposit due" value={fmt(deposit)} muted />}
            </div>

            <div className="mt-5 space-y-2">
              <Button
                className="w-full gradient-primary text-primary-foreground"
                disabled={locked}
                onClick={() => setAcceptOpen(true)}
              >
                <CheckCircle2 className="h-4 w-4 mr-2" /> Accept quote
              </Button>
              <Button variant="outline" className="w-full" disabled={locked} onClick={() => setChangeOpen(true)}>
                <MessageSquare className="h-4 w-4 mr-2" /> Request changes
              </Button>
              <Button
                variant="ghost"
                className="w-full text-muted-foreground hover:text-destructive"
                disabled={locked}
                onClick={() => setDeclineOpen(true)}
              >
                <XCircle className="h-4 w-4 mr-2" /> Decline
              </Button>
            </div>
          </HtcCard>
        </div>
      </div>

      <RequestChangesDialog
        open={changeOpen}
        onClose={() => setChangeOpen(false)}
        token={publicToken}
        onDone={() => { setChangeOpen(false); qc.invalidateQueries({ queryKey: ["portal-quote", publicToken] }); }}
      />
      <AcceptDialog
        open={acceptOpen}
        onClose={() => setAcceptOpen(false)}
        token={publicToken}
        onDone={() => { setAcceptOpen(false); router.invalidate(); }}
      />
      <DeclineDialog
        open={declineOpen}
        onClose={() => setDeclineOpen(false)}
        token={publicToken}
        onDone={() => { setDeclineOpen(false); router.invalidate(); }}
      />
    </div>
  );
}

function Section({ title, body, icon }: { title: string; body: string; icon?: React.ReactNode }) {
  return (
    <HtcCard className="p-5">
      <div className="flex items-center gap-2 mb-2">
        {icon}<h2 className="text-sm font-semibold">{title}</h2>
      </div>
      <div className="text-sm text-muted-foreground whitespace-pre-wrap leading-relaxed">{body}</div>
    </HtcCard>
  );
}

function Row({ label, value, muted }: { label: string; value: string; muted?: boolean }) {
  return (
    <div className={cn("flex items-baseline justify-between text-sm", muted && "text-muted-foreground")}>
      <span>{label}</span><span className="tabular-nums">{value}</span>
    </div>
  );
}

function InstanceCard({
  instance, locked, onSelect,
}: {
  instance: PortalInstance; locked: boolean;
  onSelect: (group: PortalOptionGroup, optionId: string) => void;
}) {
  const selectedIds = new Map(instance.selections.map((s) => [s.option_group_id, s.option_id]));
  return (
    <HtcCard variant="elevated" className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] uppercase tracking-widest text-primary">
            {instance.module?.category ?? "Module"}
          </p>
          <h3 className="text-lg font-semibold mt-0.5">{instance.label || instance.module?.name}</h3>
          {instance.module?.description && (
            <p className="text-sm text-muted-foreground mt-1">{instance.module.description}</p>
          )}
        </div>
        {instance.cached_total != null && (
          <div className="text-right shrink-0">
            <p className="text-xs text-muted-foreground">From</p>
            <p className="text-lg font-semibold">{fmt(Number(instance.cached_total))}</p>
          </div>
        )}
      </div>

      {instance.groups.length > 0 && (
        <div className="mt-5 space-y-4">
          {instance.groups.map((g) => {
            const anySelectable = g.options.some((o) => o.customer_selectable);
            const selected = selectedIds.get(g.id);
            return (
              <div key={g.id}>
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2">
                  {g.name}
                </p>
                <div className="grid sm:grid-cols-2 gap-2">
                  {g.options.map((o) => {
                    const active = selected === o.id;
                    const clickable = !locked && o.customer_selectable && anySelectable;
                    return (
                      <button
                        key={o.id}
                        disabled={!clickable}
                        onClick={() => clickable && onSelect(g, o.id)}
                        className={cn(
                          "text-left rounded-xl border p-3 transition-all",
                          active
                            ? "border-primary bg-primary/5 shadow-glow"
                            : "border-border bg-secondary/30",
                          clickable && !active && "hover:border-primary/60 hover:bg-secondary/60",
                          !clickable && "opacity-70 cursor-not-allowed",
                        )}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-sm font-medium">{o.label}</p>
                            {o.description && (
                              <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{o.description}</p>
                            )}
                          </div>
                          {Number(o.price_delta) !== 0 && (
                            <span className={cn(
                              "text-xs font-semibold whitespace-nowrap px-2 py-0.5 rounded-full",
                              Number(o.price_delta) > 0 ? "bg-primary/10 text-primary" : "bg-emerald-500/10 text-emerald-500",
                            )}>
                              {Number(o.price_delta) > 0 ? "+" : ""}{fmt(Number(o.price_delta))}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </HtcCard>
  );
}

// ----- Dialogs -------------------------------------------------------------

function RequestChangesDialog({ open, onClose, token, onDone }: {
  open: boolean; onClose: () => void; token: string; onDone: () => void;
}) {
  const [name, setName] = useState(""); const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const fn = useServerFn(requestPortalChanges);
  const mut = useMutation({
    mutationFn: () => fn({ data: { token, name, email, message } }),
    onSuccess: onDone,
  });
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader><DialogTitle>Request changes</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <Field label="Your name"><Input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} /></Field>
          <Field label="Email"><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={255} /></Field>
          <Field label="What would you like changed?">
            <Textarea rows={5} value={message} onChange={(e) => setMessage(e.target.value)} maxLength={2000} />
          </Field>
          {mut.error && <p className="text-xs text-destructive">{(mut.error as Error).message}</p>}
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button disabled={mut.isPending || !name || !email || !message} onClick={() => mut.mutate()}>Send request</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function AcceptDialog({ open, onClose, token, onDone }: {
  open: boolean; onClose: () => void; token: string; onDone: () => void;
}) {
  const [stage, setStage] = useState<"identity" | "code">("identity");
  const [name, setName] = useState(""); const [email, setEmail] = useState("");
  const [otp, setOtp] = useState(""); const [devCode, setDevCode] = useState<string | undefined>();
  const issueFn = useServerFn(issuePortalOtp);
  const acceptFn = useServerFn(acceptPortalQuote);
  const issueMut = useMutation({
    mutationFn: () => issueFn({ data: { token, email } }),
    onSuccess: (r) => { setDevCode(r.devCode); setStage("code"); },
  });
  const acceptMut = useMutation({
    mutationFn: () => acceptFn({ data: {
      token, name, email, otp,
      userAgent: typeof navigator !== "undefined" ? navigator.userAgent : null,
    }}),
    onSuccess: onDone,
  });
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{stage === "identity" ? "Confirm your identity" : "Enter your code"}</DialogTitle>
        </DialogHeader>
        {stage === "identity" ? (
          <>
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">
                We'll send a 6-digit code to confirm this acceptance.
              </p>
              <Field label="Full name"><Input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} /></Field>
              <Field label="Email"><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={255} /></Field>
              {issueMut.error && <p className="text-xs text-destructive">{(issueMut.error as Error).message}</p>}
            </div>
            <DialogFooter>
              <Button variant="ghost" onClick={onClose}>Cancel</Button>
              <Button disabled={issueMut.isPending || !name || !email} onClick={() => issueMut.mutate()}>
                Send code
              </Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">Enter the 6-digit code sent to {email}.</p>
              {devCode && (
                <div className="text-xs bg-secondary rounded-lg p-2 border border-border">
                  <span className="text-muted-foreground">Dev code (email delivery pending):</span>{" "}
                  <span className="font-mono font-semibold">{devCode}</span>
                </div>
              )}
              <Field label="Code">
                <Input value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  inputMode="numeric" maxLength={6} className="tracking-[0.4em] text-center text-lg" />
              </Field>
              {acceptMut.error && <p className="text-xs text-destructive">{(acceptMut.error as Error).message}</p>}
            </div>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setStage("identity")}>Back</Button>
              <Button
                className="gradient-primary text-primary-foreground"
                disabled={acceptMut.isPending || otp.length !== 6}
                onClick={() => acceptMut.mutate()}
              >
                <CheckCircle2 className="h-4 w-4 mr-2" /> Accept quote
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function DeclineDialog({ open, onClose, token, onDone }: {
  open: boolean; onClose: () => void; token: string; onDone: () => void;
}) {
  const [name, setName] = useState(""); const [email, setEmail] = useState("");
  const [reason, setReason] = useState("");
  const fn = useServerFn(declinePortalQuote);
  const mut = useMutation({
    mutationFn: () => fn({ data: {
      token, reason, name, email,
      userAgent: typeof navigator !== "undefined" ? navigator.userAgent : null,
    }}),
    onSuccess: onDone,
  });
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader><DialogTitle>Decline quote</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">
            This will lock the quote. A new revision can be issued if you change your mind.
          </p>
          <Field label="Your name"><Input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} /></Field>
          <Field label="Email"><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={255} /></Field>
          <Field label="Reason (optional)">
            <Textarea rows={4} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={2000} />
          </Field>
          {mut.error && <p className="text-xs text-destructive">{(mut.error as Error).message}</p>}
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button
            variant="destructive"
            disabled={mut.isPending || !name || !email}
            onClick={() => mut.mutate()}
          >
            Decline
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs">{label}</Label>
      {children}
    </div>
  );
}
