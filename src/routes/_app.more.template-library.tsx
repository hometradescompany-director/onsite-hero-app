import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { PageHeader } from "@/components/PageHeader";
import {
  QUOTE_TEMPLATES,
  FOLLOWUP_TEMPLATES,
  VARIATION_TEMPLATES,
  INSPECTION_REPORTS,
  DEPOSIT_REQUESTS,
} from "@/lib/template-library";
import { Search, Copy, FileText, MessageSquare, Wrench, ClipboardCheck, Banknote } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/_app/more/template-library")({ component: TemplateLibraryPage });

type Tab = "quotes" | "followups" | "variations" | "inspections" | "deposits";

const TABS: { id: Tab; label: string; icon: React.ComponentType<{ className?: string }>; count: number }[] = [
  { id: "quotes", label: "Quotes", icon: FileText, count: QUOTE_TEMPLATES.length },
  { id: "followups", label: "Follow-ups", icon: MessageSquare, count: FOLLOWUP_TEMPLATES.length },
  { id: "variations", label: "Variations", icon: Wrench, count: VARIATION_TEMPLATES.length },
  { id: "inspections", label: "Inspections", icon: ClipboardCheck, count: INSPECTION_REPORTS.length },
  { id: "deposits", label: "Deposits", icon: Banknote, count: DEPOSIT_REQUESTS.length },
];

function copy(text: string) {
  navigator.clipboard.writeText(text).then(() => toast.success("Copied to clipboard"));
}

function Card({ children }: { children: React.ReactNode }) {
  return <div className="surface rounded-2xl border border-border shadow-card p-4">{children}</div>;
}

function TemplateLibraryPage() {
  const [tab, setTab] = useState<Tab>("quotes");
  const [query, setQuery] = useState("");

  const q = query.trim().toLowerCase();

  const filteredQuotes = useMemo(
    () => QUOTE_TEMPLATES.filter((t) => !q || [t.name, t.category, t.summary, t.tags.join(" ")].join(" ").toLowerCase().includes(q)),
    [q],
  );
  const filteredFollowups = useMemo(
    () => FOLLOWUP_TEMPLATES.filter((t) => !q || [t.title, t.stage, t.body].join(" ").toLowerCase().includes(q)),
    [q],
  );
  const filteredVariations = useMemo(
    () => VARIATION_TEMPLATES.filter((t) => !q || [t.title, t.trigger, t.body].join(" ").toLowerCase().includes(q)),
    [q],
  );
  const filteredInspections = useMemo(
    () => INSPECTION_REPORTS.filter((t) => !q || [t.name, t.scope].join(" ").toLowerCase().includes(q)),
    [q],
  );
  const filteredDeposits = useMemo(
    () => DEPOSIT_REQUESTS.filter((t) => !q || [t.title, t.tone, t.body].join(" ").toLowerCase().includes(q)),
    [q],
  );

  return (
    <div>
      <PageHeader title="Template library" subtitle="Quotes · follow-ups · variations · inspections · deposits" back="/more" />

      <div className="px-4 pt-3 space-y-3">
        <div className="flex gap-2 overflow-x-auto -mx-4 px-4 pb-1 no-scrollbar">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border ${
                tab === t.id
                  ? "gradient-primary text-primary-foreground border-transparent shadow-glow"
                  : "bg-secondary border-border text-secondary-foreground"
              }`}
            >
              <t.icon className="h-3.5 w-3.5" />
              {t.label}
              <span className="opacity-70">·{t.count}</span>
            </button>
          ))}
        </div>

        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search templates…"
            className="w-full rounded-xl border border-border bg-background pl-9 pr-3 py-2 text-sm"
          />
        </div>

        {tab === "quotes" && (
          <div className="space-y-2">
            {filteredQuotes.map((t) => (
              <Card key={t.id}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[11px] uppercase tracking-wider text-muted-foreground">{t.category}</p>
                    <p className="font-semibold leading-tight">{t.name}</p>
                  </div>
                  {t.priceFrom != null && (
                    <span className="text-xs font-semibold whitespace-nowrap">from ${t.priceFrom.toLocaleString()}</span>
                  )}
                </div>
                <p className="text-xs text-muted-foreground mt-2">{t.summary}</p>
                <div className="mt-2 grid grid-cols-2 gap-2 text-[11px]">
                  <div>
                    <p className="font-semibold text-foreground mb-0.5">Includes</p>
                    <ul className="text-muted-foreground list-disc pl-3 space-y-0.5">
                      {t.inclusions.slice(0, 4).map((i, idx) => <li key={idx}>{i}</li>)}
                    </ul>
                  </div>
                  <div>
                    <p className="font-semibold text-foreground mb-0.5">Excludes</p>
                    <ul className="text-muted-foreground list-disc pl-3 space-y-0.5">
                      {t.exclusions.slice(0, 4).map((i, idx) => <li key={idx}>{i}</li>)}
                    </ul>
                  </div>
                </div>
                <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
                  <span>{t.estimateHours.low}–{t.estimateHours.high}h · {t.tags.join(" · ")}</span>
                  <button
                    onClick={() => copy(`${t.name}\n\n${t.summary}\n\nIncludes:\n- ${t.inclusions.join("\n- ")}\n\nExcludes:\n- ${t.exclusions.join("\n- ")}`)}
                    className="inline-flex items-center gap-1 text-primary"
                  >
                    <Copy className="h-3 w-3" /> Copy
                  </button>
                </div>
              </Card>
            ))}
          </div>
        )}

        {tab === "followups" && (
          <div className="space-y-2">
            {filteredFollowups.map((t) => (
              <Card key={t.id}>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[11px] uppercase tracking-wider text-muted-foreground">{t.stage} · {t.channel}</p>
                    <p className="font-semibold leading-tight">{t.title}</p>
                  </div>
                  <button onClick={() => copy(t.body)} className="inline-flex items-center gap-1 text-primary text-xs">
                    <Copy className="h-3 w-3" /> Copy
                  </button>
                </div>
                <pre className="mt-2 whitespace-pre-wrap font-sans text-xs text-foreground/90 leading-relaxed">{t.body}</pre>
              </Card>
            ))}
          </div>
        )}

        {tab === "variations" && (
          <div className="space-y-2">
            {filteredVariations.map((t) => (
              <Card key={t.id}>
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold leading-tight">{t.title}</p>
                  <button onClick={() => copy(`${t.title}\n\nTrigger: ${t.trigger}\n\n${t.body}\n\nPricing: ${t.pricingHint}`)} className="inline-flex items-center gap-1 text-primary text-xs">
                    <Copy className="h-3 w-3" /> Copy
                  </button>
                </div>
                <p className="text-[11px] uppercase tracking-wider text-muted-foreground mt-1">Trigger</p>
                <p className="text-xs">{t.trigger}</p>
                <p className="text-[11px] uppercase tracking-wider text-muted-foreground mt-2">Customer note</p>
                <p className="text-xs whitespace-pre-wrap">{t.body}</p>
                <p className="text-[11px] uppercase tracking-wider text-muted-foreground mt-2">Pricing</p>
                <p className="text-xs">{t.pricingHint}</p>
              </Card>
            ))}
          </div>
        )}

        {tab === "inspections" && (
          <div className="space-y-2">
            {filteredInspections.map((t) => (
              <Card key={t.id}>
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold leading-tight">{t.name}</p>
                  <button
                    onClick={() => {
                      const sectionsText = t.sections.map((s) => `${s.heading}\n- ${s.checks.join("\n- ")}`).join("\n\n");
                      copy(`${t.name}\n\nScope: ${t.scope}\n\n${sectionsText}\n\nRecommendations: ${t.recommendationsBlock}`);
                    }}
                    className="inline-flex items-center gap-1 text-primary text-xs"
                  >
                    <Copy className="h-3 w-3" /> Copy
                  </button>
                </div>
                <p className="text-xs text-muted-foreground mt-1">{t.scope}</p>
                <div className="mt-2 space-y-2">
                  {t.sections.map((s, idx) => (
                    <div key={idx}>
                      <p className="text-[11px] uppercase tracking-wider text-muted-foreground">{s.heading}</p>
                      <ul className="text-xs list-disc pl-4 space-y-0.5">
                        {s.checks.map((c, i) => <li key={i}>{c}</li>)}
                      </ul>
                    </div>
                  ))}
                </div>
                <p className="text-[11px] uppercase tracking-wider text-muted-foreground mt-2">Recommendations</p>
                <p className="text-xs">{t.recommendationsBlock}</p>
              </Card>
            ))}
          </div>
        )}

        {tab === "deposits" && (
          <div className="space-y-2">
            {filteredDeposits.map((t) => (
              <Card key={t.id}>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[11px] uppercase tracking-wider text-muted-foreground">{t.tone} · {t.channel}</p>
                    <p className="font-semibold leading-tight">{t.title}</p>
                  </div>
                  <button onClick={() => copy(t.body)} className="inline-flex items-center gap-1 text-primary text-xs">
                    <Copy className="h-3 w-3" /> Copy
                  </button>
                </div>
                <pre className="mt-2 whitespace-pre-wrap font-sans text-xs text-foreground/90 leading-relaxed">{t.body}</pre>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
