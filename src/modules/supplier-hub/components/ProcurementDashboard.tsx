import { AlertTriangle, Truck, TrendingUp, Package } from "lucide-react";
import {
  MOCK_ORDERS,
  MOCK_SPEND_BY_CATEGORY,
  MOCK_SPEND_BY_SUPPLIER,
  MOCK_SUPPLIERS,
} from "..";
import type { ProcurementOrderStatus, SpendBucket } from "../types";

const orderTone: Record<ProcurementOrderStatus, string> = {
  Draft: "bg-muted text-muted-foreground border-border",
  Sent: "bg-info/15 text-info border-info/30",
  Confirmed: "bg-primary/15 text-primary border-primary/30",
  "In Transit": "bg-warning/15 text-warning border-warning/30",
  Delivered: "bg-success/15 text-success border-success/30",
  Delayed: "bg-destructive/15 text-destructive border-destructive/30",
  Cancelled: "bg-muted text-muted-foreground border-border",
};

export function ProcurementDashboard() {
  const delayed = MOCK_ORDERS.filter((o) => o.status === "Delayed");
  const inFlight = MOCK_ORDERS.filter((o) =>
    ["Sent", "Confirmed", "In Transit"].includes(o.status),
  );
  const totalSpend = MOCK_SPEND_BY_SUPPLIER.reduce((s, b) => s + b.value, 0);
  const supplierName = (id: string) =>
    MOCK_SUPPLIERS.find((s) => s.id === id)?.name ?? id;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-2">
        <Stat icon={<TrendingUp className="h-4 w-4" />} label="Monthly spend" value={`$${totalSpend.toLocaleString()}`} />
        <Stat icon={<Truck className="h-4 w-4" />} label="In transit" value={`${inFlight.length}`} />
        <Stat
          icon={<AlertTriangle className="h-4 w-4" />}
          label="Delayed"
          value={`${delayed.length}`}
          tone={delayed.length ? "destructive" : undefined}
        />
      </div>

      {delayed.length > 0 && (
        <section className="rounded-2xl border border-destructive/30 bg-destructive/5 p-3 space-y-2">
          <p className="text-xs font-semibold text-destructive flex items-center gap-1.5">
            <AlertTriangle className="h-3.5 w-3.5" /> Urgent procurement alerts
          </p>
          {delayed.map((o) => (
            <div key={o.id} className="text-xs">
              <p className="font-medium">
                {o.reference} · {supplierName(o.supplierId)}
              </p>
              <p className="text-muted-foreground">{o.trackingNote ?? "Delivery delayed"}</p>
            </div>
          ))}
        </section>
      )}

      <section className="space-y-2">
        <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
          Active orders
        </p>
        {MOCK_ORDERS.map((o) => (
          <div
            key={o.id}
            className="rounded-xl border border-border bg-card p-3 flex items-start gap-3"
          >
            <div className="grid place-items-center h-10 w-10 rounded-lg bg-muted">
              <Package className="h-4 w-4 text-muted-foreground" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold truncate">
                {o.reference}{" "}
                <span className="text-muted-foreground font-normal">
                  · {supplierName(o.supplierId)}
                </span>
              </p>
              <p className="text-[11px] text-muted-foreground truncate">
                {o.jobTitle ? `${o.jobTitle} · ` : ""}
                {o.itemCount} items
                {o.trackingNote ? ` · ${o.trackingNote}` : ""}
              </p>
            </div>
            <div className="text-right">
              <span
                className={`text-[10px] px-2 py-0.5 rounded-full border ${orderTone[o.status]}`}
              >
                {o.status}
              </span>
              <p className="text-[11px] font-mono mt-0.5">${o.total.toFixed(0)}</p>
            </div>
          </div>
        ))}
      </section>

      <div className="grid grid-cols-1 gap-3">
        <SpendChart title="Spend by supplier" buckets={MOCK_SPEND_BY_SUPPLIER} />
        <SpendChart title="Spend by category" buckets={MOCK_SPEND_BY_CATEGORY} />
      </div>
    </div>
  );
}

function Stat({
  icon,
  label,
  value,
  tone,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  tone?: "destructive";
}) {
  return (
    <div
      className={`rounded-xl border p-3 ${
        tone === "destructive"
          ? "border-destructive/30 bg-destructive/5"
          : "border-border bg-card"
      }`}
    >
      <div
        className={`flex items-center gap-1 text-[10px] uppercase tracking-wider ${
          tone === "destructive" ? "text-destructive" : "text-muted-foreground"
        }`}
      >
        {icon}
        <span>{label}</span>
      </div>
      <p className="text-lg font-semibold mt-0.5">{value}</p>
    </div>
  );
}

function SpendChart({ title, buckets }: { title: string; buckets: SpendBucket[] }) {
  const max = Math.max(...buckets.map((b) => b.value), 1);
  return (
    <div className="rounded-2xl border border-border bg-card p-3 space-y-2">
      <p className="text-xs font-semibold">{title}</p>
      <div className="space-y-1.5">
        {buckets.map((b) => (
          <div key={b.label}>
            <div className="flex justify-between text-[11px] text-muted-foreground mb-0.5">
              <span>{b.label}</span>
              <span className="font-mono">${b.value.toLocaleString()}</span>
            </div>
            <div className="h-1.5 rounded-full bg-muted overflow-hidden">
              <div
                className="h-full bg-primary"
                style={{ width: `${(b.value / max) * 100}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
