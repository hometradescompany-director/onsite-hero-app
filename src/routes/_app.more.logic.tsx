import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { PageHeader } from "@/components/PageHeader";
import { LIBRARY_CATEGORIES, INTENT_TAGS } from "@/modules/services";
import { BUSINESS_RULES, QUOTE_STATUSES, INVOICE_STATUSES, JOB_STATUSES_FULL } from "@/modules/business-rules";
import {
  PRICING_LINE_ITEMS,
  PRICING_GUARDRAILS,
  INTERNAL_RATES,
  MINIMUM_CHARGES,
  QUOTING_ALLOWANCES,
  INSTALLER_PAY_STRUCTURES,
  COMPANY_PROVIDES,
  INSTALLER_PROVIDES,
  PAY_BANDS,
  BUSINESS_RETENTION,
  MATERIALS_MARGIN_NOTES,
} from "@/modules/pricing";
import {
  Cog, Workflow, ShieldCheck, Tags, Sparkles, BookOpen, AlertTriangle,
  CheckCircle2, ChevronRight, X, Wand2, Calculator, DollarSign,
  Users, Briefcase, Percent, Truck, FileText,
} from "lucide-react";

export const Route = createFileRoute("/_app/more/logic")({ component: LogicLayerPage });

type Tab = "rules" | "pricing" | "categories" | "statuses" | "intents" | "assistant";




const BUSINESS_RULES: { id: string; title: string; detail: string; override?: string }[] = [
  { id: "br1", title: "Deposit required before scheduling", detail: "A job cannot move to Scheduled until its deposit status is confirmed.", override: "Manual override available with note." },
  { id: "br2", title: "Materials deposit before ordering materials", detail: "Materials orders are blocked until the agreed materials deposit is received." },
  { id: "br3", title: "Job stage progression", detail: "Job stages flow Lead → Quoted → Awaiting Deposit → Scheduled → In Progress → Awaiting Materials / Delayed by Weather → Completed → Invoiced → Paid → Archived." },
  { id: "br4", title: "Quote lifecycle", detail: "Quotes move through Draft, Sent, Accepted, Rejected, Renegotiation Requested, Expired, or Converted to Job." },
  { id: "br5", title: "Invoice lifecycle", detail: "Invoices move through Draft, Sent, Part Paid, Paid, Overdue, or Written Off." },
  { id: "br6", title: "AI suggestions require user approval", detail: "Any AI-generated wording or suggestion must be reviewed and approved before being sent to a customer or applied to a quote." },
];

const QUOTE_STATUSES = ["Draft", "Sent", "Accepted", "Rejected", "Renegotiation Requested", "Expired", "Converted to Job"];
const INVOICE_STATUSES = ["Draft", "Sent", "Part Paid", "Paid", "Overdue", "Written Off"];
const JOB_STATUSES_FULL = [
  "Lead", "Quoted", "Awaiting Deposit", "Scheduled", "In Progress",
  "Awaiting Materials", "Delayed by Weather", "Completed", "Invoiced", "Paid", "Archived",
];

const ASSISTANT_ACTIONS = [
  { id: "a1", title: "Improve quote wording", icon: Sparkles },
  { id: "a2", title: "Generate client message", icon: Sparkles },
  { id: "a3", title: "Build SOP from line item", icon: Workflow },
  { id: "a4", title: "Review quote for missing exclusions", icon: ShieldCheck },
  { id: "a5", title: "Suggest upsells", icon: Sparkles },
  { id: "a6", title: "Turn site notes into quote", icon: BookOpen },
  { id: "a7", title: "Create payment reminder", icon: Sparkles },
  { id: "a8", title: "Create variation quote", icon: Workflow },
  { id: "a9", title: "Explain scope to customer", icon: BookOpen },
  { id: "a10", title: "Summarise job history", icon: BookOpen },
];

function LogicLayerPage() {
  const [tab, setTab] = useState<Tab>("rules");
  const [openAction, setOpenAction] = useState<string | null>(null);

  return (
    <div>
      <PageHeader title="Logic layer" subtitle="Internal foundation · rules · templates · AI placeholders" back="/more" />

      <div className="px-4 pt-4 space-y-4">
        <div className="surface rounded-2xl border border-border p-4 flex items-start gap-3">
          <div className="grid place-items-center h-10 w-10 rounded-xl gradient-primary text-primary-foreground shadow-glow shrink-0">
            <Cog className="h-5 w-5" />
          </div>
          <div className="text-sm">
            <p className="font-semibold">Internal system foundation</p>
            <p className="text-muted-foreground text-xs mt-1">
              Business rules, service categories, statuses, intent tags and the Trade Assistant
              placeholder sit underneath quoting, jobs, payments, templates and SOPs.
            </p>
          </div>
        </div>

        <div className="flex gap-2 overflow-x-auto -mx-4 px-4 pb-1 no-scrollbar">
          {([
            ["rules", "Business rules"],
            ["pricing", "Pricing formula"],
            ["categories", "Categories"],
            ["statuses", "Statuses"],
            ["intents", "Intent tags"],
            ["assistant", "Trade Assistant"],
          ] as [Tab, string][]).map(([k, label]) => (
            <button key={k} onClick={() => setTab(k)}
              className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                tab === k ? "gradient-primary text-primary-foreground border-transparent" : "bg-secondary text-secondary-foreground border-border"
              }`}>
              {label}
            </button>
          ))}
        </div>

        {tab === "pricing" && <PricingFormula />}


        {tab === "rules" && (
          <div className="space-y-2">
            {BUSINESS_RULES.map((r) => (
              <div key={r.id} className="surface rounded-2xl border border-border p-4">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <p className="font-semibold text-sm">{r.title}</p>
                    <p className="text-xs text-muted-foreground mt-1">{r.detail}</p>
                    {r.override && (
                      <p className="text-[11px] text-amber-600 dark:text-amber-400 mt-1.5 flex items-center gap-1">
                        <AlertTriangle className="h-3 w-3" /> {r.override}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            ))}
            <SeparationCard />
          </div>
        )}

        {tab === "categories" && (
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground px-1">Reused across quotes, jobs, templates and SOPs.</p>
            <div className="flex flex-wrap gap-2">
              {LIBRARY_CATEGORIES.map((c) => (
                <span key={c} className="px-3 py-1.5 rounded-full bg-secondary border border-border text-xs font-medium">{c}</span>
              ))}
            </div>
          </div>
        )}

        {tab === "statuses" && (
          <div className="space-y-3">
            <StatusGroup title="Quote statuses" items={QUOTE_STATUSES} />
            <StatusGroup title="Invoice statuses" items={INVOICE_STATUSES} />
            <StatusGroup title="Job statuses" items={JOB_STATUSES_FULL} />
          </div>
        )}

        {tab === "intents" && (
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground px-1">Intent tags help match rough line items to library templates.</p>
            <div className="flex flex-wrap gap-2">
              {INTENT_TAGS.map((tag) => (
                <span key={tag} className="px-3 py-1.5 rounded-full bg-primary/10 text-primary border border-primary/20 text-xs font-medium inline-flex items-center gap-1">
                  <Tags className="h-3 w-3" /> {tag}
                </span>
              ))}
            </div>
          </div>
        )}

        {tab === "assistant" && (
          <div className="space-y-3">
            <div className="surface rounded-2xl border border-amber-500/30 bg-amber-500/5 p-4 text-xs">
              <p className="font-semibold flex items-center gap-1.5 text-amber-700 dark:text-amber-400">
                <Wand2 className="h-4 w-4" /> Placeholder area
              </p>
              <p className="text-muted-foreground mt-1">
                These actions are not live yet. When connected, the assistant will draw on your
                approved business rules, service templates, SOP library and quote history.
                Every output is shown to you for review before it is used.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {ASSISTANT_ACTIONS.map((a) => (
                <button key={a.id} onClick={() => setOpenAction(a.title)}
                  className="text-left surface rounded-2xl border border-border p-3 hover:border-primary/40 transition">
                  <div className="grid place-items-center h-9 w-9 rounded-xl bg-primary/10 text-primary mb-2">
                    <a.icon className="h-4 w-4" />
                  </div>
                  <p className="text-xs font-semibold leading-tight">{a.title}</p>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {openAction && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4" onClick={() => setOpenAction(null)}>
          <div className="surface-elevated rounded-2xl border border-border max-w-sm w-full p-5" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-3 mb-3">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Trade Assistant</p>
                <p className="font-semibold">{openAction}</p>
              </div>
              <button onClick={() => setOpenAction(null)} className="p-1 -m-1 text-muted-foreground hover:text-foreground"><X className="h-4 w-4" /></button>
            </div>
            <p className="text-sm text-muted-foreground">
              This assistant will use your approved business rules, service templates, SOP library
              and quote history to generate trade-specific suggestions.
            </p>
            <p className="text-xs text-muted-foreground mt-3">
              Every suggestion will be shown for your review before being applied. The assistant
              will not auto-approve quotes, pricing, compliance or safety decisions.
            </p>
            <button onClick={() => setOpenAction(null)}
              className="w-full mt-4 py-2.5 rounded-xl gradient-primary text-primary-foreground text-sm font-semibold">
              Got it
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function StatusGroup({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="surface rounded-2xl border border-border p-4">
      <p className="text-[11px] uppercase tracking-wider text-muted-foreground mb-2">{title}</p>
      <div className="flex flex-wrap gap-1.5">
        {items.map((s, i) => (
          <span key={s} className="inline-flex items-center gap-1 text-xs">
            <span className="px-2.5 py-1 rounded-md bg-secondary border border-border font-medium">{s}</span>
            {i < items.length - 1 && <ChevronRight className="h-3 w-3 text-muted-foreground" />}
          </span>
        ))}
      </div>
    </div>
  );
}

function SeparationCard() {
  return (
    <div className="surface rounded-2xl border border-border p-4">
      <p className="text-[11px] uppercase tracking-wider text-muted-foreground mb-2">Where things live</p>
      <ul className="text-xs space-y-1.5">
        <li>• <span className="font-semibold">Business rules</span> live in the hub (this page).</li>
        <li>• <span className="font-semibold">Templates and SOPs</span> live in the Smart Quote Library.</li>
        <li>• <span className="font-semibold">AI suggestions</span> must be reviewed and approved by you.</li>
        <li>• AI assists with wording, interpretation and drafting — not with approving quotes, pricing, compliance or safety decisions.</li>
      </ul>
    </div>
  );
}

const PRICING_LINE_ITEMS: { label: string; description: string }[] = [
  { label: "Direct Materials", description: "Raw supplier cost for all products, fixings and fittings required for the job (ex GST)." },
  { label: "Materials Handling / Procurement Margin", description: "Margin on materials to cover sourcing, ordering, pickup, delivery, storage and waste." },
  { label: "Installer Labour", description: "On-site hours at the installer pay rate. Tracked internally, never shown to the customer." },
  { label: "Business Labour Margin", description: "The uplift between installer pay and the customer charge-out rate. Covers supervision, training and bench time." },
  { label: "Quoting / Sales Commission", description: "Allowance for the time and effort to quote, follow up and win the job. Includes any external lead commission." },
  { label: "Vehicle & Travel Allowance", description: "Fuel, tolls, parking, vehicle wear and travel time to and from the site." },
  { label: "Admin / Insurance / Warranty Allowance", description: "Office overhead, software, scheduling, invoicing, public liability insurance and future callback reserve." },
  { label: "Profit Margin", description: "Return on risk. The business must earn a margin above break-even to fund growth, reserves and reinvestment." },
  { label: "GST", description: "Australian GST at 10%. Shown as a separate line on every quote and invoice." },
];

const PRICING_GUARDRAILS = [
  "Pricing should never be based only on wages plus materials. Every job must contribute to business overhead, quoting time, vehicles, tools, software, insurance, admin, warranty support, profit, and future growth.",
  "Every quote line carries labour, materials, admin, warranty and profit transparently — no hidden uplifts.",
  "Materials margin defaults to 25%. Anything above must be tagged with a reason on the quote.",
  "Installer pay is never shown to customers. It is tracked internally for job profitability only.",
  "Commission is only applied when the lead source is flagged as commissioned.",
  "Net profit below 15% requires manual approval before the quote can be sent.",
  "All percentages are editable per job, but the defaults are the source of truth.",
];

const INTERNAL_RATES: { role: string; rate: string; note?: string }[] = [
  { role: "Director / Specialist", rate: "$120/hr + GST", note: "Complex diagnostics, specialist scope, after-hours or emergency callouts." },
  { role: "Lead Installer", rate: "$95/hr + GST", note: "Primary trade work: carpentry, plumbing rough-in, electrical, tiling, roofing." },
  { role: "Assistant / Labourer", rate: "$55/hr + GST", note: "Site prep, clean-up, material handling, support tasks. Billed at charge-out rate, not internal wage." },
  { role: "Roofing / Height / High-Risk", rate: "$130–$150/hr + GST", note: "Height access, harness work, steep pitch, confined space or high-risk trade tasks." },
];

const MINIMUM_CHARGES: { label: string; amount: string; note?: string }[] = [
  { label: "Minimum Job Charge", amount: "$250–$350 + GST", note: "Callout or very small task under 2 hours." },
  { label: "Minimum Half-Day Target", amount: "$500–$700 + GST", note: "Up to 4 hours on site." },
  { label: "Minimum Full-Day (1 lead)", amount: "$900–$1,200 + GST", note: "Full day with one lead installer." },
  { label: "Minimum Full-Day (lead + assistant)", amount: "$1,200–$1,600 + GST", note: "Full day with lead installer plus assistant." },
];

const QUOTING_ALLOWANCES: { label: string; amount: string; note?: string }[] = [
  { label: "Default quoting allowance", amount: "7.5% of labour", note: "Standard allocation for quoting, follow-up and admin on every job." },
  { label: "Minimum quoting allowance", amount: "$75", note: "Per accepted job. Applies even when the labour component is very small." },
  { label: "Complex quote / design / scope", amount: "$150–$350", note: "Detailed scopes, design input, multiple site visits, or extensive risk assessment." },
];

const INSTALLER_PAY_STRUCTURES = [
  "Hourly wage",
  "Day rate",
  "Subcontractor percentage",
  "Labour-only commission",
  "Hybrid base plus performance bonus",
];

const COMPANY_PROVIDES = [
  "Leads",
  "Brand",
  "Quoting system",
  "Customer communication",
  "Scheduling",
  "Invoicing",
  "Materials coordination",
  "Warranty framework",
  "Business structure",
];

const INSTALLER_PROVIDES = [
  "Labour",
  "On-site execution",
  "Job photos and records",
  "Customer professionalism",
  "Site cleanliness",
  "Quality control",
];

const PAY_BANDS: { role: string; rate: string; note?: string }[] = [
  { role: "Employee lead installer", rate: "$35–$50/hr", note: "Depending on skill, licence, independence, and vehicle responsibility." },
  { role: "Subcontractor", rate: "35%–50% of labour revenue", note: "Depending on whether they provide vehicle, tools, insurance, and materials pickup." },
  { role: "Vehicle operator / crew lead", rate: "40%–55% of labour revenue", note: "After materials, hire equipment, and direct job costs are removed." },
];

const BUSINESS_RETENTION = {
  target: "45%–60% of labour revenue",
  covers: "quoting, admin, acquisition, software, warranty, insurance, vehicles, brand growth, and profit",
};

const MATERIALS_MARGIN_NOTES = [
  "Default materials margin: 25% on top of supplier cost (ex GST).",
  "Covers sourcing time, supplier runs, pickup, delivery, storage, returns and waste.",
  "Anything above 25% must be tagged on the quote with a reason (e.g. special order, freight, low-volume supplier).",
  "Materials margin is separate from labour margin — never blend the two to disguise pricing.",
  "Customer-supplied materials still attract a handling fee for receiving, checking, storing and warranty risk.",
];

function Accordion({
  title,
  icon: Icon,
  defaultOpen = false,
  children,
}: {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="surface rounded-2xl border border-border overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="w-full flex items-center gap-3 p-4 text-left hover:bg-secondary/40 transition-colors"
      >
        <div className="grid place-items-center h-9 w-9 rounded-xl bg-primary/10 text-primary shrink-0">
          <Icon className="h-4 w-4" />
        </div>
        <p className="flex-1 text-sm font-semibold">{title}</p>
        <ChevronRight
          className={`h-4 w-4 text-muted-foreground shrink-0 transition-transform ${open ? "rotate-90" : ""}`}
        />
      </button>
      {open && <div className="px-4 pb-4 pt-1 space-y-3">{children}</div>}
    </div>
  );
}

function RateRow({
  label,
  amount,
  note,
  icon: Icon = DollarSign,
}: {
  label: string;
  amount: string;
  note?: string;
  icon?: React.ComponentType<{ className?: string }>;
}) {
  return (
    <div className="flex items-start justify-between gap-3 rounded-xl bg-secondary/50 border border-border p-3">
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold">{label}</p>
        {note && <p className="text-xs text-muted-foreground mt-0.5">{note}</p>}
      </div>
      <div className="flex items-center gap-1 text-xs sm:text-sm font-semibold text-right shrink-0">
        <Icon className="h-3.5 w-3.5 text-primary shrink-0" />
        <span className="whitespace-normal sm:whitespace-nowrap">{amount}</span>
      </div>
    </div>
  );
}

function PricingFormula() {
  return (
    <div className="space-y-3">
      <div className="surface rounded-2xl border border-border p-4 flex items-start gap-3">
        <div className="grid place-items-center h-10 w-10 rounded-xl gradient-primary text-primary-foreground shadow-glow shrink-0">
          <Calculator className="h-5 w-5" />
        </div>
        <div className="text-sm min-w-0">
          <p className="font-semibold">Standardised Transparent Pricing Formula</p>
          <p className="text-muted-foreground text-xs mt-1">
            Source of truth for how every quote, job and invoice is priced. Tap each
            section to expand.
          </p>
        </div>
      </div>

      <Accordion title="Formula Summary" icon={Calculator} defaultOpen>
        <div>
          <p className="text-sm font-semibold mb-2">Final Job Price =</p>
          <ul className="space-y-2">
            {PRICING_LINE_ITEMS.map((item) => (
              <li key={item.label} className="flex items-start gap-3">
                <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-primary shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm font-medium">{item.label}</p>
                  <p className="text-xs text-muted-foreground">{item.description}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-xl bg-secondary/50 border border-border p-3">
          <p className="text-[11px] uppercase tracking-wider text-muted-foreground mb-1">Why this matters</p>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Pricing should never be based only on wages plus materials. Every job must
            contribute to business overhead, quoting time, vehicles, tools, software,
            insurance, admin, warranty support, profit, and future growth.
          </p>
        </div>
      </Accordion>

      <Accordion title="Internal Rate Table" icon={DollarSign}>
        <div>
          <p className="text-[11px] uppercase tracking-wider text-muted-foreground mb-2">Internal labour rates</p>
          <div className="space-y-2">
            {INTERNAL_RATES.map((r) => (
              <RateRow key={r.role} label={r.role} amount={r.rate} note={r.note} />
            ))}
          </div>
        </div>
        <div>
          <p className="text-[11px] uppercase tracking-wider text-muted-foreground mb-2">Minimum charges</p>
          <div className="space-y-2">
            {MINIMUM_CHARGES.map((c) => (
              <RateRow key={c.label} label={c.label} amount={c.amount} note={c.note} />
            ))}
          </div>
        </div>
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-3">
          <p className="text-xs font-semibold flex items-center gap-1.5 text-amber-700 dark:text-amber-400 mb-1">
            <AlertTriangle className="h-3.5 w-3.5" /> Internal note
          </p>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Assistant or labourer wage cost is not the same as charge-out rate. A labourer
            paid $18.50/hr internally should still be billed as productive site capacity
            at the business charge-out rate.
          </p>
        </div>
      </Accordion>

      <Accordion title="Materials Margin" icon={Percent}>
        <ul className="text-xs space-y-2">
          {MATERIALS_MARGIN_NOTES.map((n, i) => (
            <li key={i} className="flex gap-2">
              <CheckCircle2 className="h-3.5 w-3.5 text-primary shrink-0 mt-0.5" />
              <span className="text-muted-foreground leading-relaxed">{n}</span>
            </li>
          ))}
        </ul>
      </Accordion>

      <Accordion title="Quoting & Sales Allowance" icon={Briefcase}>
        <p className="text-xs text-muted-foreground leading-relaxed">
          Quoting, diagnosing, customer communication, scheduling, materials selection,
          risk assessment, and scope writing are real business labour and must be built
          into pricing.
        </p>
        <div className="space-y-2">
          {QUOTING_ALLOWANCES.map((a) => (
            <RateRow key={a.label} label={a.label} amount={a.amount} note={a.note} />
          ))}
        </div>
        <div className="text-xs text-muted-foreground space-y-1">
          <p>For small jobs, the quoting allowance may be built into the minimum job charge.</p>
          <p>For larger jobs, the quoting allowance can be calculated as either:</p>
          <ul className="list-disc list-inside ml-1 space-y-0.5">
            <li>5%–10% of the labour component; or</li>
            <li>3%–7% of the total job value, depending on job size and complexity.</li>
          </ul>
        </div>
      </Accordion>

      <Accordion title="Installer Pay & Second Vehicle Scaling" icon={Truck}>
        <p className="text-xs text-muted-foreground leading-relaxed">
          The business aims to pay installers strongly while maintaining enough margin
          for quoting, admin, warranty, software, vehicles, insurance, customer
          acquisition, and profit.
        </p>
        <div>
          <p className="text-xs font-semibold mb-1.5">Installer compensation may be structured as:</p>
          <ul className="text-xs text-muted-foreground space-y-1 list-disc list-inside ml-1">
            {INSTALLER_PAY_STRUCTURES.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <div className="rounded-xl bg-secondary/50 border border-border p-3">
            <p className="text-xs font-semibold flex items-center gap-1.5 mb-1.5">
              <Truck className="h-3.5 w-3.5 text-primary" /> Company provides
            </p>
            <ul className="text-xs text-muted-foreground space-y-1 list-disc list-inside ml-1">
              {COMPANY_PROVIDES.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
          <div className="rounded-xl bg-secondary/50 border border-border p-3">
            <p className="text-xs font-semibold flex items-center gap-1.5 mb-1.5">
              <Users className="h-3.5 w-3.5 text-primary" /> Installer provides
            </p>
            <ul className="text-xs text-muted-foreground space-y-1 list-disc list-inside ml-1">
              {INSTALLER_PROVIDES.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        </div>
        <div className="space-y-2">
          {PAY_BANDS.map((b) => (
            <RateRow key={b.role} label={b.role} amount={b.rate} note={b.note} icon={Briefcase} />
          ))}
        </div>
        <div className="rounded-xl bg-primary/5 border border-primary/20 p-3">
          <p className="text-xs font-semibold flex items-center gap-1.5 mb-1">
            <Percent className="h-3.5 w-3.5 text-primary" /> Business retention target
          </p>
          <p className="text-sm font-semibold">{BUSINESS_RETENTION.target}</p>
          <p className="text-xs text-muted-foreground mt-0.5">To cover {BUSINESS_RETENTION.covers}.</p>
        </div>
      </Accordion>

      <Accordion title="Customer-Facing Pricing Explanation" icon={FileText}>
        <p className="text-xs text-muted-foreground leading-relaxed">
          Our pricing is based on a transparent professional trade formula.
        </p>
        <div>
          <p className="text-xs font-semibold mb-1.5">Each quote may include:</p>
          <ul className="text-xs text-muted-foreground space-y-1 list-disc list-inside ml-1">
            <li>Labour time required to complete the work properly</li>
            <li>Materials, fixings, consumables, and waste allowance</li>
            <li>Travel, setup, loading, and supplier collection time</li>
            <li>Access difficulty, height, safety, and site-risk factors</li>
            <li>Admin, insurance, warranty, and business operating costs</li>
            <li>GST where applicable</li>
          </ul>
        </div>
        <p className="text-xs text-muted-foreground leading-relaxed">
          We do not price work based only on hourly wages and material receipts.
          Professional trade work also requires quoting, planning, tools, vehicles,
          insurance, compliance, safety, warranty support, and long-term business
          responsibility.
        </p>
        <p className="text-xs text-muted-foreground leading-relaxed">
          This allows us to provide reliable service, stand behind the work, and avoid
          rushed or underfunded jobs.
        </p>
      </Accordion>

      <Accordion title="Guardrails & Override Policy" icon={ShieldCheck}>
        <ul className="text-xs space-y-1.5">
          {PRICING_GUARDRAILS.map((g, i) => (
            <li key={i} className="flex gap-2">
              <CheckCircle2 className="h-3.5 w-3.5 text-primary shrink-0 mt-0.5" />
              <span>{g}</span>
            </li>
          ))}
        </ul>
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-3">
          <p className="text-xs font-semibold flex items-center gap-1.5 text-amber-700 dark:text-amber-400">
            <AlertTriangle className="h-3.5 w-3.5" /> Override policy
          </p>
          <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
            Any deviation from these defaults must be recorded on the quote with a
            reason. The Trade Assistant and quote builder both pull from this formula —
            change it here and every new quote follows the new rule.
          </p>
        </div>
      </Accordion>
    </div>
  );
}

