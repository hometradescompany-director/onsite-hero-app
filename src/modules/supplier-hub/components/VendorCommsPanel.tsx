import { Phone, Mail, MessageSquare, FileText, User } from "lucide-react";
import { MOCK_COMMS, MOCK_SUPPLIERS } from "..";
import type { CommsChannel } from "../types";

const channelIcon: Record<CommsChannel, React.ReactNode> = {
  Call: <Phone className="h-3.5 w-3.5" />,
  Email: <Mail className="h-3.5 w-3.5" />,
  SMS: <MessageSquare className="h-3.5 w-3.5" />,
  "Portal Note": <FileText className="h-3.5 w-3.5" />,
  "In Person": <User className="h-3.5 w-3.5" />,
};

export function VendorCommsPanel() {
  const supplierName = (id: string) =>
    MOCK_SUPPLIERS.find((s) => s.id === id)?.name ?? id;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2">
        <button className="h-11 rounded-xl bg-primary text-primary-foreground text-sm font-semibold">
          New supplier note
        </button>
        <button className="h-11 rounded-xl border border-border text-sm font-semibold">
          Log a call
        </button>
      </div>

      <section className="space-y-2">
        <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
          Recent supplier activity
        </p>
        {MOCK_COMMS.map((c) => (
          <div
            key={c.id}
            className="rounded-xl border border-border bg-card p-3 flex items-start gap-3"
          >
            <div className="grid place-items-center h-8 w-8 rounded-lg bg-muted text-muted-foreground">
              {channelIcon[c.channel]}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium">
                {supplierName(c.supplierId)}{" "}
                <span className="text-[10px] text-muted-foreground font-normal">
                  · {c.channel} · {c.direction === "in" ? "Inbound" : "Outbound"}
                </span>
              </p>
              <p className="text-[11px] text-muted-foreground">{c.summary}</p>
            </div>
            <span className="text-[10px] text-muted-foreground whitespace-nowrap">
              {new Date(c.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
            </span>
          </div>
        ))}
      </section>

      <p className="text-[11px] text-muted-foreground text-center pt-2">
        Scaffold · message threading + Twilio integration land in a later pass.
      </p>
    </div>
  );
}
