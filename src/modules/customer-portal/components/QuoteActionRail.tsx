// Sticky totals + accept/change/decline action rail.
// Extracted from portal.quote.$publicToken.tsx.
import { HtcCard } from "@/components/htc";
import { Button } from "@/components/ui/button";
import { CheckCircle2, MessageSquare, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";

const fmt = (n: number) =>
  new Intl.NumberFormat("en-AU", { style: "currency", currency: "AUD", maximumFractionDigits: 0 }).format(n ?? 0);

function Row({ label, value, muted }: { label: string; value: string; muted?: boolean }) {
  return (
    <div className={cn("flex items-baseline justify-between text-sm", muted && "text-muted-foreground")}>
      <span>{label}</span><span className="tabular-nums">{value}</span>
    </div>
  );
}

export function QuoteActionRail({
  subtotal, gst, gstRate, total, deposit, locked, onAccept, onChange, onDecline,
}: {
  subtotal: number; gst: number; gstRate: number; total: number; deposit: number;
  locked: boolean;
  onAccept: () => void; onChange: () => void; onDecline: () => void;
}) {
  return (
    <div className="lg:sticky lg:top-4 lg:self-start space-y-3">
      <HtcCard variant="elevated" className="p-5">
        <p className="text-[10px] uppercase tracking-widest text-muted-foreground">Live total</p>
        <div className="mt-1 space-y-1.5">
          <Row label="Subtotal" value={fmt(subtotal)} />
          <Row label={`GST (${Math.round(gstRate * 100)}%)`} value={fmt(gst)} />
          <div className="h-px bg-border my-2" />
          <div className="flex items-baseline justify-between">
            <span className="text-sm font-semibold">Total</span>
            <span className="text-2xl font-bold tracking-tight">{fmt(total)}</span>
          </div>
          {deposit > 0 && <Row label="Deposit due" value={fmt(deposit)} muted />}
        </div>

        <div className="mt-5 space-y-2">
          <Button className="w-full gradient-primary text-primary-foreground" disabled={locked} onClick={onAccept}>
            <CheckCircle2 className="h-4 w-4 mr-2" /> Accept quote
          </Button>
          <Button variant="outline" className="w-full" disabled={locked} onClick={onChange}>
            <MessageSquare className="h-4 w-4 mr-2" /> Request changes
          </Button>
          <Button
            variant="ghost"
            className="w-full text-muted-foreground hover:text-destructive"
            disabled={locked}
            onClick={onDecline}
          >
            <XCircle className="h-4 w-4 mr-2" /> Decline
          </Button>
        </div>
      </HtcCard>
    </div>
  );
}
