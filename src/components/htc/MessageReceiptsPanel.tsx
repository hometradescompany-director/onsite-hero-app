// Steward view of message envelopes and their four receipts. Each state shows
// only its own recorded receipt; an absent receipt is shown as absent.
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { listMessageReceipts } from "@/modules/gateway/lib/message-receipts.functions";
import { StatusPill } from "@/components/htc-ui";

const STATES = ["accepted", "delivered", "observed", "acted"] as const;
const LABEL: Record<(typeof STATES)[number], string> = {
  accepted: "Accepted",
  delivered: "Delivered",
  observed: "Observed",
  acted: "Acted",
};

function clock(ms: number): string {
  return new Date(ms).toLocaleString(undefined, { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
}

/** Opaque references are shortened for reading; the full value stays in the title. */
function short(ref: string): string {
  return ref.length > 34 ? `${ref.slice(0, 22)}…${ref.slice(-8)}` : ref;
}

export function MessageReceiptsPanel() {
  const fetchReceipts = useServerFn(listMessageReceipts);
  const { data, isLoading, error } = useQuery({
    queryKey: ["message-receipts"],
    queryFn: () => fetchReceipts(),
    staleTime: 15_000,
  });
  const messages = data?.messages ?? [];

  return (
    <section aria-labelledby="message-receipts-heading" className="surface rounded-xl border border-border p-3 space-y-3">
      <div>
        <h2 id="message-receipts-heading" className="text-sm font-semibold">Message receipts</h2>
        <p className="text-[11px] text-muted-foreground">
          Each receipt is recorded on its own evidence. One is never assumed from another.
        </p>
      </div>
      {isLoading ? (
        <p className="text-xs text-muted-foreground">Loading receipts…</p>
      ) : error ? (
        <p role="alert" className="text-xs text-destructive">Message receipts are unavailable.</p>
      ) : messages.length === 0 ? (
        <p className="text-xs text-muted-foreground">No message has been admitted yet.</p>
      ) : (
        <ul className="space-y-2 max-h-80 overflow-y-auto">
          {messages.map((message) => (
            <li key={message.envelopeEventId} className="rounded-lg border border-border p-2.5 space-y-2">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 items-baseline">
                <p className="text-xs font-mono truncate" title={`${message.actorRef} → ${message.recipientRef}`}>
                  {short(message.actorRef)} → {short(message.recipientRef)}
                </p>
                <p className="text-[10px] text-muted-foreground tabular-nums shrink-0">{clock(message.issuedAtMs)}</p>
              </div>
              <dl className="grid grid-cols-2 gap-1.5">
                {STATES.map((state) => {
                  const receipt = message.receipts[state];
                  const recorded = receipt.atMs !== null && receipt.attesterRef !== null;
                  return (
                    <div key={state} className="rounded-md bg-muted/40 px-2 py-1.5 min-w-0">
                      <dt className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-medium">{LABEL[state]}</span>
                        <StatusPill tone={recorded ? "success" : "muted"}>{recorded ? "Recorded" : "No receipt"}</StatusPill>
                      </dt>
                      <dd className="text-[10px] text-muted-foreground truncate" title={recorded ? `${receipt.attesterRef} · ${receipt.evidenceRef}` : undefined}>
                        {recorded ? `${clock(receipt.atMs as number)} · ${short(receipt.attesterRef as string)}` : "Nothing attested"}
                      </dd>
                    </div>
                  );
                })}
              </dl>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
