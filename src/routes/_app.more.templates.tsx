import { pageHead } from "@/lib/site";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { PRICING_TEMPLATES } from "@/lib/templates";
import { SERVICE_CATEGORIES, fmtMoney, type ServiceCategory } from "@/lib/store";
import { PageHeader } from "@/components/PageHeader";
import { Check, ShieldCheck, ScrollText } from "lucide-react";

export const Route = createFileRoute("/_app/more/templates")({
  head: () => pageHead("Templates", "Service templates grouped by category."), component: TemplatesPage });

function TemplatesPage() {
  const [cat, setCat] = useState<ServiceCategory>("Roofing");
  const t = PRICING_TEMPLATES.find((x) => x.category === cat)!;
  return (
    <div>
      <PageHeader title="Pricing templates" subtitle="Flat rates · Included · Conditions · Warranty" back="/more" />
      <div className="px-4 pt-3">
        <div className="flex gap-2 overflow-x-auto -mx-4 px-4 pb-3 no-scrollbar">
          {SERVICE_CATEGORIES.map((c) => (
            <button key={c} onClick={() => setCat(c)}
              className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-medium border ${cat === c ? "gradient-primary text-primary-foreground border-transparent shadow-glow" : "bg-secondary border-border text-secondary-foreground"}`}>
              {c}
            </button>
          ))}
        </div>

        <div className="space-y-4">
          <section className="surface rounded-2xl p-4 border border-border shadow-card">
            <p className="text-xs uppercase tracking-wider text-muted-foreground mb-2">Flat-rate pricing</p>
            <ul className="divide-y divide-border">
              {t.items.map((i, idx) => (
                <li key={idx} className="flex items-center justify-between py-2.5">
                  <span className="text-sm pr-3">{i.description}</span>
                  <span className="text-sm font-semibold whitespace-nowrap">{fmtMoney(i.price)}</span>
                </li>
              ))}
            </ul>
          </section>

          <Block title="What's included" icon={Check} text={t.included} />
          <Block title="Conditions" icon={ScrollText} text={t.conditions} />
          <Block title="Warranty & limits" icon={ShieldCheck} text={t.warranty} />
        </div>
      </div>
    </div>
  );
}

function Block({ title, icon: Icon, text }: any) {
  return (
    <section className="surface rounded-2xl p-4 border border-border shadow-card">
      <div className="flex items-center gap-2 mb-2">
        <Icon className="h-4 w-4 text-primary" />
        <p className="text-xs uppercase tracking-wider text-muted-foreground">{title}</p>
      </div>
      <p className="text-sm leading-relaxed whitespace-pre-wrap">{text}</p>
    </section>
  );
}
