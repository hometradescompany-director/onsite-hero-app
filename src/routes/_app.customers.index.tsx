import { pageHead } from "@/lib/site";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useStore, store, uid } from "@/lib/store";
import { PageHeader } from "@/components/PageHeader";
import { Plus, Search, User } from "lucide-react";
import { recordEvent } from "@/modules/steward";

export const Route = createFileRoute("/_app/customers/")({
  head: () => pageHead("Customers", "Search and open the customer records held in Atlas."), component: CustomersPage });

function CustomersPage() {
  const customers = useStore((s) => s.customers);
  const [q, setQ] = useState("");
  const [adding, setAdding] = useState(false);

  const list = customers.filter((c) => (c.name + c.address + c.phone).toLowerCase().includes(q.toLowerCase()));

  return (
    <div>
      <PageHeader
        title="Customers"
        subtitle={`${customers.length} on file`}
        right={
          <button onClick={() => setAdding(true)} className="grid place-items-center h-9 w-9 rounded-full gradient-primary text-primary-foreground shadow-glow">
            <Plus className="h-5 w-5" />
          </button>
        }
      />

      <div className="px-4 pt-3 space-y-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, address, phone"
            className="w-full pl-10 pr-3 py-3 rounded-xl bg-input border border-border text-sm placeholder:text-muted-foreground" />
        </div>

        {adding && <NewCustomer onClose={() => setAdding(false)} />}

        <div className="space-y-2">
          {list.map((c) => (
            <Link to="/customers/$id" params={{ id: c.id }} key={c.id}
              className="flex items-center gap-3 surface rounded-2xl p-3.5 border border-border shadow-card">
              <div className="grid place-items-center h-11 w-11 rounded-full bg-accent text-foreground shrink-0">
                <User className="h-5 w-5" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold truncate">{c.name}</p>
                <p className="text-xs text-muted-foreground truncate">{c.address}</p>
                <p className="text-[11px] text-muted-foreground">{c.phone}</p>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

function NewCustomer({ onClose }: { onClose: () => void }) {
  const [f, setF] = useState({ name: "", phone: "", email: "", address: "" });
  return (
    <div className="surface rounded-2xl p-4 border border-border shadow-card space-y-2">
      <p className="text-sm font-semibold">New customer</p>
      {(["name", "phone", "email", "address"] as const).map((k) => (
        <input key={k} placeholder={k[0].toUpperCase() + k.slice(1)} value={f[k]}
          onChange={(e) => setF({ ...f, [k]: e.target.value })}
          className="w-full px-3 py-2.5 rounded-xl bg-input border border-border text-sm" />
      ))}
      <div className="flex gap-2 pt-1">
        <button onClick={onClose} className="flex-1 py-2.5 rounded-xl bg-secondary text-sm font-medium">Cancel</button>
        <button
          onClick={() => {
            if (!f.name || !f.phone) return;
            const id = uid();
            store.set((s) => ({ ...s, customers: [{ id, createdAt: Date.now(), ...f }, ...s.customers] }));
            recordEvent({ name: "customer.created", pillar: "communications", cellKind: "customer", cellId: id, payload: { name: f.name } });
            onClose();
          }}
          className="flex-1 py-2.5 rounded-xl gradient-primary text-primary-foreground text-sm font-semibold">Save</button>
      </div>
    </div>
  );
}
