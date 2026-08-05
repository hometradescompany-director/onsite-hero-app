// Staff-side relay of the customer's quote verification code.
//
// The customer portal never displays the code (that would let anyone holding
// the quote link accept on the customer's behalf). Until automated email
// delivery is configured, staff read the pending code here and relay it to the
// customer by phone. The code disappears the moment it is used or expires.
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { KeyRound, Copy, Check } from "lucide-react";
import { toast } from "sonner";
import {
  getPendingPortalOtp,
  type PendingPortalOtp,
} from "@/modules/customer-portal/lib/quote-portal.functions";

function countdown(expiresAt: string, now: number) {
  const ms = new Date(expiresAt).getTime() - now;
  if (ms <= 0) return "expired";
  const total = Math.floor(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

export function PendingVerificationCard({ quoteId }: { quoteId: string }) {
  const fetchPending = useServerFn(getPendingPortalOtp);
  const [now, setNow] = useState(() => Date.now());
  const [copied, setCopied] = useState(false);

  const { data } = useQuery<PendingPortalOtp>({
    queryKey: ["portal-pending-otp", quoteId],
    queryFn: () => fetchPending({ data: { quoteId } }),
    refetchInterval: 10_000,
    retry: false,
  });

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  if (!data?.pending) return null;
  const remaining = countdown(data.expires_at, now);
  if (remaining === "expired") return null;

  const copy = async () => {
    await navigator.clipboard.writeText(data.code);
    setCopied(true);
    toast.success("Verification code copied");
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <section className="space-y-2" aria-live="polite">
      <h2 className="text-sm font-semibold px-1 inline-flex items-center gap-1.5">
        <KeyRound className="h-4 w-4" /> Verification code requested
      </h2>
      <div className="surface rounded-2xl p-3 border border-primary/40 space-y-2">
        <div className="flex items-center gap-3">
          <span className="text-2xl font-semibold tracking-[0.3em] tabular-nums">{data.code}</span>
          <button
            onClick={copy}
            className="ml-auto px-3 py-1.5 rounded-xl bg-input border border-border text-xs font-semibold inline-flex items-center gap-1.5"
            aria-label="Copy verification code"
          >
            {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />} Copy
          </button>
        </div>
        <p className="text-xs text-muted-foreground">
          Requested by {data.email} · expires in {remaining}
        </p>
        <p className="text-xs text-muted-foreground">
          Read this code to the customer so they can confirm acceptance. It is never shown in
          their portal.
        </p>
      </div>
    </section>
  );
}
