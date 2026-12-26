// Customer-facing interactive quote portal.
// The URL uses an opaque public_token — internal IDs are never exposed.
// All reads and writes go through SECURITY DEFINER RPCs wrapped by server fns.
// Presentation is composed from module components under
// `@/modules/customer-portal/components/*` to keep this route lean.
import { createFileRoute, notFound, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMemo, useState } from "react";
import { useSuspenseQuery, useMutation, useQueryClient, queryOptions } from "@tanstack/react-query";
import {
  getPortalQuote, updatePortalSelection,
  type PortalQuotePayload,
} from "@/modules/customer-portal/lib/quote-portal.functions";
import { HtcCard, SectionHeader } from "@/components/htc";
import { Sparkles, Shield, FileText, CreditCard } from "lucide-react";
import { QuotePortalHero } from "@/modules/customer-portal/components/QuotePortalHero";
import { QuoteInstanceCard } from "@/modules/customer-portal/components/QuoteInstanceCard";
import { QuoteActionRail } from "@/modules/customer-portal/components/QuoteActionRail";
import {
  RequestChangesDialog, AcceptDialog, DeclineDialog,
} from "@/modules/customer-portal/components/QuoteDialogs";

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
        <p className="text-sm text-muted-foreground">{(error as Error).message}</p>
      </div>
    </div>
  ),
});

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

  const subtotal = useMemo(() => {
    let t = payload.quote.subtotal ?? 0;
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

  const gstRate = Number(payload.quote.gst_rate ?? 0.1);
  const gst = subtotal * gstRate;
  const total = subtotal + gst;
  const deposit = payload.quote.deposit_amount || total * (Number(payload.quote.deposit_pct ?? 0) / 100);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <QuotePortalHero payload={payload} locked={locked} />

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
                <QuoteInstanceCard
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

        <QuoteActionRail
          subtotal={subtotal}
          gst={gst}
          gstRate={gstRate}
          total={total}
          deposit={deposit}
          locked={locked}
          onAccept={() => setAcceptOpen(true)}
          onChange={() => setChangeOpen(true)}
          onDecline={() => setDeclineOpen(true)}
        />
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
        onDone={() => { setAcceptOpen(false); void qc.invalidateQueries({ queryKey: ["portal-quote", publicToken] }); router.invalidate(); }}
      />
      <DeclineDialog
        open={declineOpen}
        onClose={() => setDeclineOpen(false)}
        token={publicToken}
        onDone={() => { setDeclineOpen(false); void qc.invalidateQueries({ queryKey: ["portal-quote", publicToken] }); router.invalidate(); }}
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
