import { createFileRoute } from "@tanstack/react-router";
import { useStore, fmtMoney, fmtDate } from "@/lib/store";

export const Route = createFileRoute("/portal/$customerId/invoices")({ component: PortalInvoices });

function PortalInvoices() {
  const { customerId } = Route.useParams();
  const invoices = useStore((s) => s.invoices.filter((i) => i.customerId === customerId));
  const total = invoices.reduce((a, i) => a + i.amount, 0);
  const paidTotal = invoices.reduce((a, i) => a + (i.paid ? i.amount : i.depositPaid), 0);
  const owing = total - paidTotal;

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Bills & deposits</h2>
        <p className="text-xs text-muted-foreground">Track what's paid and what's outstanding.</p>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <Stat label="Billed" value={fmtMoney(total)} />
        <Stat label="Paid" value={fmtMoney(paidTotal)} tone="success" />
        <Stat label="Owing" value={fmtMoney(owing)} tone={owing > 0 ? "primary" : "muted"} />
      </div>

      {invoices.length === 0 && <p className="text-sm text-muted-foreground">No invoices yet.</p>}

      {invoices.map((i) => {
        const remaining = i.paid ? 0 : i.amount - i.depositPaid;
        const pct = i.amount === 0 ? 0 : Math.round(((i.paid ? i.amount : i.depositPaid) / i.amount) * 100);
        return (
          <div key={i.id} className="rounded-2xl bg-[var(--surface)] border border-border shadow-card p-4">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-muted-foreground">{i.number}</p>
                <p className="text-base font-semibold mt-0.5">{fmtMoney(i.amount)}</p>
                <p className="text-[11px] text-muted-foreground">Issued {fmtDate(i.createdAt)}</p>
              </div>
              <span className={`text-[11px] font-medium px-2 py-1 rounded-full ${i.paid ? "bg-[var(--success)]/15 text-[var(--success)]" : "bg-[var(--primary)]/15 text-[var(--primary)]"}`}>
                {i.paid ? "Paid" : remaining === i.amount ? "Awaiting deposit" : "Partial"}
              </span>
            </div>
            <div className="mt-3 h-1.5 rounded-full bg-[var(--muted)] overflow-hidden">
              <div className="h-full gradient-primary" style={{ width: `${pct}%` }} />
            </div>
            <div className="flex justify-between text-[11px] text-muted-foreground mt-1.5">
              <span>Deposit paid: {fmtMoney(i.depositPaid)}</span>
              <span>Remaining: {fmtMoney(remaining)}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: "success" | "primary" | "muted" }) {
  const c = tone === "success" ? "text-[var(--success)]" : tone === "primary" ? "text-[var(--primary)]" : "";
  return (
    <div className="rounded-2xl bg-[var(--surface)] border border-border p-3">
      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className={`text-sm font-semibold mt-0.5 tabular-nums ${c}`}>{value}</p>
    </div>
  );
}
