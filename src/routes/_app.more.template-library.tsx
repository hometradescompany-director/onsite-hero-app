import { pageHead } from "@/lib/site";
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
import { useCustomTemplates } from "@/lib/custom-templates";
import { AddTemplateDialog } from "@/components/AddTemplateDialog";
import { Search, Copy, FileText, MessageSquare, Wrench, ClipboardCheck, Banknote, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/_app/more/template-library")({
  head: () => pageHead("Template library", "Templates for quotes, follow-ups, variations, inspections and deposits."), component: TemplateLibraryPage });

type Tab = "quotes" | "followups" | "variations" | "inspections" | "deposits";

const TAB_META: { id: Tab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "quotes", label: "Quotes", icon: FileText },
  { id: "followups", label: "Follow-ups", icon: MessageSquare },
  { id: "variations", label: "Variations", icon: Wrench },
  { id: "inspections", label: "Inspections", icon: ClipboardCheck },
  { id: "deposits", label: "Deposits", icon: Banknote },
];

function copy(text: string) {
  navigator.clipboard.writeText(text).then(() => toast.success("Copied to clipboard"));
}

function Card({ children }: { children: React.ReactNode }) {
  return <div className="surface rounded-2xl border border-border shadow-card p-4">{children}</div>;
}

function CustomBadge() {
  return <span className="ml-2 text-[9px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-primary/15 text-primary font-semibold">Custom</span>;
}

function TemplateLibraryPage() {
  const [tab, setTab] = useState<Tab>("quotes");
  const [query, setQuery] = useState("");
  const [addOpen, setAddOpen] = useState(false);

  const customQuotes = useCustomTemplates("quotes");
  const customFollowups = useCustomTemplates("followups");
  const customVariations = useCustomTemplates("variations");
  const customInspections = useCustomTemplates("inspections");
  const customDeposits = useCustomTemplates("deposits");

  const counts: Record<Tab, number> = {
    quotes: QUOTE_TEMPLATES.length + customQuotes.items.length,
    followups: FOLLOWUP_TEMPLATES.length + customFollowups.items.length,
    variations: VARIATION_TEMPLATES.length + customVariations.items.length,
    inspections: INSPECTION_REPORTS.length + customInspections.items.length,
    deposits: DEPOSIT_REQUESTS.length + customDeposits.items.length,
  };

  const q = query.trim().toLowerCase();

  const allQuotes = useMemo(() => [...customQuotes.items, ...QUOTE_TEMPLATES], [customQuotes.items]);
  const allFollowups = useMemo(() => [...customFollowups.items, ...FOLLOWUP_TEMPLATES], [customFollowups.items]);
  const allVariations = useMemo(() => [...customVariations.items, ...VARIATION_TEMPLATES], [customVariations.items]);
  const allInspections = useMemo(() => [...customInspections.items, ...INSPECTION_REPORTS], [customInspections.items]);
  const allDeposits = useMemo(() => [...customDeposits.items, ...DEPOSIT_REQUESTS], [customDeposits.items]);

  const customIds = {
    quotes: new Set(customQuotes.items.map((t) => t.id)),
    followups: new Set(customFollowups.items.map((t) => t.id)),
    variations: new Set(customVariations.items.map((t) => t.id)),
    inspections: new Set(customInspections.items.map((t) => t.id)),
    deposits: new Set(customDeposits.items.map((t) => t.id)),
  };

  const filteredQuotes = useMemo(
    () => allQuotes.filter((t) => !q || [t.name, t.category, t.summary, t.tags.join(" ")].join(" ").toLowerCase().includes(q)),
    [q, allQuotes],
  );
  const filteredFollowups = useMemo(
    () => allFollowups.filter((t) => !q || [t.title, t.stage, t.body].join(" ").toLowerCase().includes(q)),
    [q, allFollowups],
  );
  const filteredVariations = useMemo(
    () => allVariations.filter((t) => !q || [t.title, t.trigger, t.body].join(" ").toLowerCase().includes(q)),
    [q, allVariations],
  );
  const filteredInspections = useMemo(
    () => allInspections.filter((t) => !q || [t.name, t.scope].join(" ").toLowerCase().includes(q)),
    [q, allInspections],
  );
  const filteredDeposits = useMemo(
    () => allDeposits.filter((t) => !q || [t.title, t.tone, t.body].join(" ").toLowerCase().includes(q)),
    [q, allDeposits],
  );

  const removeFor = (id: string) => {
    if (tab === "quotes") customQuotes.remove(id);
    else if (tab === "followups") customFollowups.remove(id);
    else if (tab === "variations") customVariations.remove(id);
    else if (tab === "inspections") customInspections.remove(id);
    else customDeposits.remove(id);
    toast.success("Removed");
  };

  const DeleteBtn = ({ id }: { id: string }) => (
    <button onClick={() => removeFor(id)} className="inline-flex items-center gap-1 text-destructive text-xs ml-2" title="Delete custom template">
      <Trash2 className="h-3 w-3" />
    </button>
  );

  return (
    <div>
      <PageHeader title="Template library" subtitle="Quotes · follow-ups · variations · inspections · deposits" back="/more" />

      <div className="px-4 pt-3 space-y-3">
        <div className="flex gap-2 overflow-x-auto -mx-4 px-4 pb-1 no-scrollbar">
          {TAB_META.map((t) => (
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
              <span className="opacity-70">·{counts[t.id]}</span>
            </button>
          ))}
        </div>

        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search templates…"
              className="w-full rounded-xl border border-border bg-background pl-9 pr-3 py-2 text-sm"
            />
          </div>
          <button
            onClick={() => setAddOpen(true)}
            className="shrink-0 inline-flex items-center gap-1.5 px-3 rounded-xl gradient-primary text-primary-foreground text-xs font-semibold shadow-glow"
          >
            <Plus className="h-4 w-4" /> Add
          </button>
        </div>

        {tab === "quotes" && (
          <div className="space-y-2">
            {filteredQuotes.map((t) => (
              <Card key={t.id}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[11px] uppercase tracking-wider text-muted-foreground">{t.category}</p>
                    <p className="font-semibold leading-tight">{t.name}{customIds.quotes.has(t.id) && <CustomBadge />}</p>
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
                  <div className="flex items-center">
                    <button
                      onClick={() => copy(`${t.name}\n\n${t.summary}\n\nIncludes:\n- ${t.inclusions.join("\n- ")}\n\nExcludes:\n- ${t.exclusions.join("\n- ")}`)}
                      className="inline-flex items-center gap-1 text-primary"
                    >
                      <Copy className="h-3 w-3" /> Copy
                    </button>
                    {customIds.quotes.has(t.id) && <DeleteBtn id={t.id} />}
                  </div>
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
                    <p className="font-semibold leading-tight">{t.title}{customIds.followups.has(t.id) && <CustomBadge />}</p>
                  </div>
                  <div className="flex items-center">
                    <button onClick={() => copy(t.body)} className="inline-flex items-center gap-1 text-primary text-xs">
                      <Copy className="h-3 w-3" /> Copy
                    </button>
                    {customIds.followups.has(t.id) && <DeleteBtn id={t.id} />}
                  </div>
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
                  <p className="font-semibold leading-tight">{t.title}{customIds.variations.has(t.id) && <CustomBadge />}</p>
                  <div className="flex items-center">
                    <button onClick={() => copy(`${t.title}\n\nTrigger: ${t.trigger}\n\n${t.body}\n\nPricing: ${t.pricingHint}`)} className="inline-flex items-center gap-1 text-primary text-xs">
                      <Copy className="h-3 w-3" /> Copy
                    </button>
                    {customIds.variations.has(t.id) && <DeleteBtn id={t.id} />}
                  </div>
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
                  <p className="font-semibold leading-tight">{t.name}{customIds.inspections.has(t.id) && <CustomBadge />}</p>
                  <div className="flex items-center">
                    <button
                      onClick={() => {
                        const sectionsText = t.sections.map((s) => `${s.heading}\n- ${s.checks.join("\n- ")}`).join("\n\n");
                        copy(`${t.name}\n\nScope: ${t.scope}\n\n${sectionsText}\n\nRecommendations: ${t.recommendationsBlock}`);
                      }}
                      className="inline-flex items-center gap-1 text-primary text-xs"
                    >
                      <Copy className="h-3 w-3" /> Copy
                    </button>
                    {customIds.inspections.has(t.id) && <DeleteBtn id={t.id} />}
                  </div>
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
                    <p className="font-semibold leading-tight">{t.title}{customIds.deposits.has(t.id) && <CustomBadge />}</p>
                  </div>
                  <div className="flex items-center">
                    <button onClick={() => copy(t.body)} className="inline-flex items-center gap-1 text-primary text-xs">
                      <Copy className="h-3 w-3" /> Copy
                    </button>
                    {customIds.deposits.has(t.id) && <DeleteBtn id={t.id} />}
                  </div>
                </div>
                <pre className="mt-2 whitespace-pre-wrap font-sans text-xs text-foreground/90 leading-relaxed">{t.body}</pre>
              </Card>
            ))}
          </div>
        )}
      </div>

      <AddTemplateDialog kind={tab} open={addOpen} onOpenChange={setAddOpen} />
    </div>
  );
}
