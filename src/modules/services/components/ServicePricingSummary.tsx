// Pricing summary block for a single service. Shows the breakdown derived
// by `computeServicePricing` — never re-implement the math inline.
import { computeServicePricing, formatMoney } from "../lib/pricing";
import type { Service } from "../types";

export function ServicePricingSummary({ service }: { service: Service }) {
  const p = computeServicePricing(service);

  const rows: { label: string; value: string; muted?: boolean }[] = [
    { label: `Lead labour (${service.defaultLabourHours}h × ${formatMoney(service.labourRate)})`, value: formatMoney(p.labourCost) },
  ];
  if (service.assistantHours > 0) {
    rows.push({
      label: `Assistant (${service.assistantHours}h × ${formatMoney(service.assistantRate)})`,
      value: formatMoney(p.assistantCost),
    });
  }
  rows.push(
    { label: "Materials (allowance)", value: formatMoney(p.materialsCost) },
    { label: `Materials margin (${Math.round(service.materialMarginPercent * 100)}%)`, value: formatMoney(p.materialsMargin) },
  );

  return (
    <section className="rounded-2xl border border-border bg-[var(--surface)] shadow-card p-4">
      <h3 className="text-xs uppercase tracking-wider text-muted-foreground mb-3">Pricing summary</h3>

      <dl className="space-y-1.5">
        {rows.map((r) => (
          <div key={r.label} className="flex justify-between text-sm">
            <dt className="text-muted-foreground">{r.label}</dt>
            <dd className="tabular-nums">{r.value}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-3 pt-3 border-t border-border space-y-1.5">
        <Row label="Computed subtotal" value={formatMoney(p.subtotal)} muted />
        <Row label={`Minimum charge${p.appliedMinimum ? " (applied)" : ""}`} value={formatMoney(service.minimumCharge)} muted />
        {service.recommendedSellPrice !== undefined && (
          <Row label="Recommended sell (override)" value={formatMoney(service.recommendedSellPrice)} muted />
        )}
      </div>

      <div className="mt-3 pt-3 border-t border-border space-y-1">
        <Row label="Sell price (ex-GST)" value={formatMoney(p.sellPrice)} strong />
        <Row label="GST" value={formatMoney(p.gst)} muted />
        <Row label="Total inc-GST" value={formatMoney(p.totalIncGst)} strong />
      </div>

      {p.appliedMinimum && (
        <p className="mt-3 text-[11px] text-amber-600">
          Minimum charge raised the sell price above the computed subtotal.
        </p>
      )}
    </section>
  );
}

function Row({ label, value, strong, muted }: { label: string; value: string; strong?: boolean; muted?: boolean }) {
  return (
    <div className={`flex justify-between text-sm ${strong ? "font-semibold" : ""}`}>
      <span className={muted ? "text-muted-foreground" : ""}>{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  );
}
