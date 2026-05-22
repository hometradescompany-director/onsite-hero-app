import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useStore, store, uid, fmtMoney, SERVICE_CATEGORIES, type ServiceCategory, type QuoteLine } from "@/lib/store";
import { PRICING_TEMPLATES } from "@/lib/templates";
import { suggestTemplates, type LibraryTemplate } from "@/lib/library";
import { PageHeader } from "@/components/PageHeader";
import { Plus, Sparkles, Trash2, Wand2, BookOpen } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/_app/quotes/new")({ component: NewQuote });

function NewQuote() {
  const router = useRouter();
  const customers = useStore((s) => s.customers);
  const libraryTemplates = useStore((s) => s.libraryTemplates);
  const [customerId, setCustomerId] = useState(customers[0]?.id ?? "");
  const [category, setCategory] = useState<ServiceCategory>("Roofing");
  const [lines, setLines] = useState<QuoteLine[]>([]);
  const [included, setIncluded] = useState("");
  const [conditions, setConditions] = useState("");
  const [warranty, setWarranty] = useState("");
  const [depositPct, setDepositPct] = useState(25);
  const [libQuery, setLibQuery] = useState("");

  const libMatches = useMemo(
    () => (libQuery.trim().length >= 2 ? suggestTemplates(libQuery, libraryTemplates, 3) : []),
    [libQuery, libraryTemplates],
  );

  const applyLibraryAsLine = (tpl: LibraryTemplate, tier?: "Bronze" | "Silver" | "Gold") => {
    const tierPrice = tpl.priceTiers.find((p) => p.label === (tier ?? "Silver"))?.price
      ?? tpl.priceTiers[0]?.price ?? 0;
    const desc = tpl.clientDescription
      ? `${tpl.name} — ${tpl.clientDescription}`
      : tpl.name;
    setLines((prev) => [...prev, { description: desc, qty: 1, price: tierPrice }]);
    if (tpl.inclusions.length && !included) setIncluded(tpl.inclusions.join("\n• ").replace(/^/, "• "));
    if (tpl.warrantyNotes && !warranty) setWarranty(tpl.warrantyNotes);
    setLibQuery("");
    toast.success(`Added "${tpl.name}" from library`);
  };

  const tpl = PRICING_TEMPLATES.find((t) => t.category === category)!;
  const total = lines.reduce((a, l) => a + l.qty * l.price, 0);


  const applyTemplate = () => {
    setLines(tpl.items.map((i) => ({ description: i.description, qty: 1, price: i.price })));
    setIncluded(tpl.included);
    setConditions(tpl.conditions);
    setWarranty(tpl.warranty);
  };

  const save = () => {
    if (!customerId || lines.length === 0) { alert("Pick a customer and add at least one line."); return; }
    const number = `Q-${1100 + store.get().quotes.length + 1}`;
    const id = uid();
    store.set((s) => ({
      ...s,
      quotes: [{ id, number, customerId, category, lines, included, conditions, warranty, status: "Draft", depositPct, createdAt: Date.now() }, ...s.quotes],
    }));
    router.navigate({ to: "/quotes/$id", params: { id } });
  };

  return (
    <div>
      <PageHeader title="New quote" back="/quotes" />
      <div className="px-4 pt-4 space-y-4">
        <Field label="Customer">
          <select value={customerId} onChange={(e) => setCustomerId(e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-input border border-border text-sm">
            {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </Field>

        <Field label="Service">
          <div className="grid grid-cols-3 gap-2">
            {SERVICE_CATEGORIES.map((c) => (
              <button key={c} onClick={() => setCategory(c)}
                className={`text-xs font-medium py-2.5 rounded-xl border transition ${category === c ? "gradient-primary text-primary-foreground border-transparent" : "bg-secondary border-border text-secondary-foreground"}`}>
                {c}
              </button>
            ))}
          </div>
        </Field>

        <button onClick={applyTemplate} className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-secondary border border-border text-sm font-semibold">
          <Sparkles className="h-4 w-4 text-primary" /> Load {category} template
        </button>

        <div>
          <div className="flex items-center justify-between mb-2 px-1">
            <p className="text-xs uppercase tracking-wider text-muted-foreground">Line items</p>
            <button onClick={() => setLines([...lines, { description: "", qty: 1, price: 0 }])} className="text-xs font-semibold text-primary inline-flex items-center gap-1">
              <Plus className="h-3 w-3" /> Add line
            </button>
          </div>
          <div className="space-y-2">
            {lines.map((l, idx) => (
              <div key={idx} className="surface rounded-2xl p-3 border border-border space-y-2">
                <input value={l.description} placeholder="Description" onChange={(e) => setLines(lines.map((x, i) => i === idx ? { ...x, description: e.target.value } : x))}
                  className="w-full px-3 py-2 rounded-lg bg-input border border-border text-sm" />
                <div className="grid grid-cols-[80px_1fr_36px] gap-2">
                  <input type="number" value={l.qty} onChange={(e) => setLines(lines.map((x, i) => i === idx ? { ...x, qty: Number(e.target.value) } : x))}
                    className="w-full px-3 py-2 rounded-lg bg-input border border-border text-sm" />
                  <input type="number" value={l.price} onChange={(e) => setLines(lines.map((x, i) => i === idx ? { ...x, price: Number(e.target.value) } : x))}
                    className="w-full px-3 py-2 rounded-lg bg-input border border-border text-sm" />
                  <button onClick={() => setLines(lines.filter((_, i) => i !== idx))} className="grid place-items-center rounded-lg bg-secondary text-destructive">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <p className="text-right text-xs text-muted-foreground">{fmtMoney(l.qty * l.price)}</p>
              </div>
            ))}
          </div>
        </div>

        <Field label="What's included"><textarea rows={3} value={included} onChange={(e) => setIncluded(e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-input border border-border text-sm" /></Field>
        <Field label="Conditions"><textarea rows={3} value={conditions} onChange={(e) => setConditions(e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-input border border-border text-sm" /></Field>
        <Field label="Warranty & limits"><textarea rows={2} value={warranty} onChange={(e) => setWarranty(e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-input border border-border text-sm" /></Field>
        <Field label={`Deposit (${depositPct}%)`}>
          <input type="range" min={0} max={50} step={5} value={depositPct} onChange={(e) => setDepositPct(Number(e.target.value))} className="w-full accent-primary" />
        </Field>

        <div className="surface-elevated rounded-2xl p-4 border border-border shadow-card flex items-center justify-between sticky bottom-24">
          <div>
            <p className="text-xs text-muted-foreground">Total</p>
            <p className="text-2xl font-semibold">{fmtMoney(total)}</p>
            <p className="text-[11px] text-muted-foreground">Deposit {fmtMoney(total * depositPct / 100)}</p>
          </div>
          <button onClick={save} className="px-5 py-3 rounded-xl gradient-primary text-primary-foreground font-semibold shadow-glow">Save quote</button>
        </div>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="text-xs uppercase tracking-wider text-muted-foreground mb-1.5 block px-1">{label}</span>
      {children}
    </label>
  );
}
