import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { PageHeader } from "@/components/PageHeader";
import { LIBRARY_CATEGORIES, INTENT_TAGS } from "@/lib/library";
import {
  Cog, Workflow, ShieldCheck, Tags, Sparkles, BookOpen, AlertTriangle,
  CheckCircle2, ChevronRight, X, Wand2, Calculator,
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

const FORMULA_INPUTS: { label: string; value: string; note?: string }[] = [
  { label: "Labour hours", value: "H", note: "Estimated on-site hours" },
  { label: "Labour charge-out rate", value: "R", note: "Customer-facing hourly rate" },
  { label: "Installer pay rate", value: "P", note: "What the installer is paid per hour" },
  { label: "Materials cost", value: "M", note: "Raw supplier cost (ex GST)" },
  { label: "Materials margin", value: "mm", note: "Default 25%" },
  { label: "Admin allowance", value: "a", note: "Default 8% of subtotal" },
  { label: "Warranty allowance", value: "w", note: "Default 5% of subtotal" },
  { label: "Commission", value: "c", note: "Default 5% to lead generator (if any)" },
  { label: "Target profit", value: "tp", note: "Default 20% net" },
  { label: "GST", value: "g", note: "10% on total ex-GST" },
];

const FORMULA_STEPS: { step: string; formula: string; detail: string }[] = [
  {
    step: "1. Labour subtotal",
    formula: "Labour = H × R",
    detail: "Hours on site multiplied by the customer charge-out rate. Travel and setup are billed inside H, not on top.",
  },
  {
    step: "2. Installer pay (internal, not added to quote)",
    formula: "Installer pay = H × P",
    detail: "Tracked for job profitability. This figure never appears on the customer quote.",
  },
  {
    step: "3. Materials with margin",
    formula: "Materials sell = M × (1 + mm)",
    detail: "Default materials margin is 25%. Margin must be approved per category if higher.",
  },
  {
    step: "4. Job subtotal",
    formula: "Subtotal = Labour + Materials sell",
    detail: "Base figure used for the percentage allowances below.",
  },
  {
    step: "5. Admin allowance",
    formula: "Admin = Subtotal × a",
    detail: "Covers quoting, scheduling, invoicing, follow-up, software. Default 8%.",
  },
  {
    step: "6. Warranty allowance",
    formula: "Warranty = Subtotal × w",
    detail: "Reserve for callbacks and warranty work. Default 5%.",
  },
  {
    step: "7. Commission (if applicable)",
    formula: "Commission = Subtotal × c",
    detail: "Applied only when the lead came from a referrer or commissioned channel. Default 5%.",
  },
  {
    step: "8. Net before profit",
    formula: "Net = Subtotal + Admin + Warranty + Commission",
    detail: "Everything the job needs to break even with internal overhead covered.",
  },
  {
    step: "9. Target profit",
    formula: "Profit = Net × tp",
    detail: "Default 20% net profit. Lower margins must be flagged on the quote and approved.",
  },
  {
    step: "10. Total ex-GST",
    formula: "Ex-GST = Net + Profit",
    detail: "Customer-facing price before tax.",
  },
  {
    step: "11. GST",
    formula: "GST = Ex-GST × 0.10",
    detail: "Australian GST at 10%, shown as a separate line on the quote.",
  },
  {
    step: "12. Customer total",
    formula: "Total = Ex-GST + GST",
    detail: "Final figure displayed to the customer. Deposit and payment schedule are derived from this.",
  },
];

const PRICING_GUARDRAILS = [
  "Every quote line carries labour, materials, admin, warranty and profit transparently — no hidden uplifts.",
  "Materials margin defaults to 25%. Anything above must be tagged with a reason on the quote.",
  "Installer pay is never shown to customers. It is tracked internally for job profitability only.",
  "Commission is only applied when the lead source is flagged as commissioned.",
  "Net profit below 15% requires manual approval before the quote can be sent.",
  "All percentages are editable per job, but the defaults are the source of truth.",
];

function PricingFormula() {
  return (
    <div className="space-y-3">
      <div className="surface rounded-2xl border border-border p-4 flex items-start gap-3">
        <div className="grid place-items-center h-10 w-10 rounded-xl gradient-primary text-primary-foreground shadow-glow shrink-0">
          <Calculator className="h-5 w-5" />
        </div>
        <div className="text-sm">
          <p className="font-semibold">Standardised Transparent Pricing Formula</p>
          <p className="text-muted-foreground text-xs mt-1">
            Source of truth for how every quote, job and invoice is priced. Labour, installer
            pay, materials margin, admin, warranty, commission, profit and GST are calculated
            using these rules so quotes stay consistent and defensible.
          </p>
        </div>
      </div>

      <div className="surface rounded-2xl border border-border p-4">
        <p className="text-[11px] uppercase tracking-wider text-muted-foreground mb-3">Inputs &amp; defaults</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {FORMULA_INPUTS.map((i) => (
            <div key={i.label} className="rounded-xl bg-secondary/60 border border-border p-3">
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-sm font-semibold">{i.label}</p>
                <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-primary/10 text-primary border border-primary/20">{i.value}</span>
              </div>
              {i.note && <p className="text-[11px] text-muted-foreground mt-1">{i.note}</p>}
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        {FORMULA_STEPS.map((s) => (
          <div key={s.step} className="surface rounded-2xl border border-border p-4">
            <p className="font-semibold text-sm">{s.step}</p>
            <p className="mt-2 text-xs font-mono px-3 py-2 rounded-lg bg-secondary border border-border inline-block">
              {s.formula}
            </p>
            <p className="text-xs text-muted-foreground mt-2">{s.detail}</p>
          </div>
        ))}
      </div>

      <div className="surface rounded-2xl border border-border p-4">
        <p className="text-[11px] uppercase tracking-wider text-muted-foreground mb-2">Guardrails</p>
        <ul className="text-xs space-y-1.5">
          {PRICING_GUARDRAILS.map((g, i) => (
            <li key={i} className="flex gap-2">
              <CheckCircle2 className="h-3.5 w-3.5 text-primary shrink-0 mt-0.5" />
              <span>{g}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="surface rounded-2xl border border-amber-500/30 bg-amber-500/5 p-4 text-xs">
        <p className="font-semibold flex items-center gap-1.5 text-amber-700 dark:text-amber-400">
          <AlertTriangle className="h-4 w-4" /> Override policy
        </p>
        <p className="text-muted-foreground mt-1">
          Any deviation from these defaults must be recorded on the quote with a reason. The
          Trade Assistant and quote builder both pull from this formula — change it here and
          every new quote follows the new rule.
        </p>
      </div>
    </div>
  );
}

