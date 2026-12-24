import { pageHead } from "@/lib/site";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useStore, store, customerById, fmtMoney, uid } from "@/lib/store";
import { PageHeader } from "@/components/PageHeader";
import { StatusBadge } from "@/components/StatusBadge";
import { Plus } from "lucide-react";
import { recordEvent } from "@/modules/steward";
import { PermissionButton } from "@/modules/permissions";

export const Route = createFileRoute("/_app/more/invoices")({
  head: () => pageHead("Invoices", "List of invoices with their status, amounts and due dates."), component: InvoicesPage });

function InvoicesPage() {
  const invoices = useStore((s) => s.invoices);
  const customers = useStore((s) => s.customers);
  const [adding, setAdding] = useState(false);

  const totalUnpaid = invoices.filter((i) => !i.paid).reduce((a, i) => a + (i.amount - i.depositPaid), 0);

  return (
    <div>
      <PageHeader title="Invoices" subtitle={`${fmtMoney(totalUnpaid)} unpaid`} back="/more"
        right={<PermissionButton permission="invoice.create" onAction={() => setAdding(true)} className="grid place-items-center h-9 w-9 rounded-full gradient-primary text-primary-foreground shadow-glow"><Plus className="h-5 w-5" /></PermissionButton>} />
      <div className="px-4 pt-4 space-y-2">
        {adding && <NewInvoice customers={customers} onClose={() => setAdding(false)} />}
        {invoices.map((i) => {
          const c = customerById(i.customerId);
          const balance = i.amount - i.depositPaid;
          return (
            <div key={i.id} className="surface rounded-2xl p-4 border border-border shadow-card">
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-semibold">{i.number}</p>
                  <p className="text-xs text-muted-foreground">{c?.name}</p>
                </div>
                <StatusBadge tone={i.paid ? "success" : "warning"}>{i.paid ? "Paid" : `${fmtMoney(balance)} due`}</StatusBadge>
              </div>
              <div className="flex items-end justify-between mt-3">
                <div>
                  <p className="text-2xl font-semibold">{fmtMoney(i.amount)}</p>
                  <p className="text-[11px] text-muted-foreground">Deposit paid: {fmtMoney(i.depositPaid)}</p>
                </div>
                <div className="flex gap-2">
                  <PermissionButton
                    permission="invoice.record_payment"
                    entityType="invoice"
                    entityId={i.id}
                    approvalReason={`Record payment for ${i.number}`}
                    onAction={() => {
                      const amt = parseFloat(prompt("Amount paid?", String(balance)) || "0");
                      if (!amt) return;
                      const fullyPaid = i.depositPaid + amt >= i.amount;
                      store.set((s) => ({ ...s, invoices: s.invoices.map((x) => x.id === i.id ? { ...x, depositPaid: x.depositPaid + amt, paid: x.depositPaid + amt >= x.amount } : x) }));
                      recordEvent({ name: fullyPaid ? "invoice.paid" : "invoice.payment_received", pillar: "operations", cellKind: "invoice", cellId: i.id, payload: { number: i.number, amount: amt, total: i.amount } });
                    }}
                    className="px-3 py-2 rounded-lg bg-secondary border border-border text-xs font-semibold">Record payment</PermissionButton>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function NewInvoice({ customers, onClose }: any) {
  const [f, setF] = useState({ customerId: customers[0]?.id ?? "", amount: 0 });
  return (
    <div className="surface rounded-2xl p-4 border border-border shadow-card space-y-2">
      <p className="text-sm font-semibold">New invoice</p>
      <select value={f.customerId} onChange={(e) => setF({ ...f, customerId: e.target.value })} className="w-full px-3 py-2.5 rounded-xl bg-input border border-border text-sm">
        {customers.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
      <input type="number" placeholder="Amount" value={f.amount || ""} onChange={(e) => setF({ ...f, amount: Number(e.target.value) })} className="w-full px-3 py-2.5 rounded-xl bg-input border border-border text-sm" />
      <div className="flex gap-2">
        <button onClick={onClose} className="flex-1 py-2.5 rounded-xl bg-secondary text-sm font-medium">Cancel</button>
        <button onClick={() => {
          const number = `INV-${2100 + store.get().invoices.length + 1}`;
          const id = uid();
          store.set((s) => ({ ...s, invoices: [{ id, number, customerId: f.customerId, amount: f.amount, depositPaid: 0, paid: false, createdAt: Date.now() }, ...s.invoices] }));
          recordEvent({ name: "invoice.issued", pillar: "operations", cellKind: "invoice", cellId: id, payload: { number, customerId: f.customerId, amount: f.amount } });
          onClose();
        }} className="flex-1 py-2.5 rounded-xl gradient-primary text-primary-foreground text-sm font-semibold">Save</button>
      </div>
    </div>
  );
}
