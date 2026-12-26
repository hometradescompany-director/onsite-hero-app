import { pageHead } from "@/lib/site";
import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { PageHeader } from "@/components/PageHeader";
import { FloatingAddButton } from "@/components/FloatingAddButton";
import { AddTaskDialog } from "@/components/AddTaskDialog";
import { useCustomTasks } from "@/lib/custom-tasks";
import { buildSeedTasks, type UnifiedTask } from "@/lib/task-library";
import { Search, ChevronDown, ChevronRight, Copy, Trash2 } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/_app/more/task-library")({
  head: () => pageHead("Task library", "Reusable tasks gathered from templates and past jobs."), component: TaskLibraryPage });

function badge(source: UnifiedTask["source"]) {
  const map = {
    library: "bg-primary/15 text-primary",
    templates: "bg-secondary text-secondary-foreground",
    merged: "bg-success/15 text-success",
    user: "bg-warning/15 text-warning-foreground",
  } as const;
  const label = source === "merged" ? "SOP + Template" : source === "library" ? "SOP" : source === "templates" ? "Template" : "Custom";
  return <span className={`text-[9px] uppercase tracking-wider px-1.5 py-0.5 rounded font-semibold ${map[source]}`}>{label}</span>;
}

const TBC = "To be completed";
const isTbc = (s: string) => s === TBC;

function TaskCard({ t, onDelete }: { t: UnifiedTask; onDelete?: () => void }) {
  const [open, setOpen] = useState(false);
  const copy = (text: string) => navigator.clipboard.writeText(text).then(() => toast.success("Copied"));
  return (
    <div className="surface rounded-2xl border border-border shadow-card">
      <button onClick={() => setOpen(!open)} className="w-full flex items-start gap-3 p-4 text-left">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="font-semibold leading-tight">{t.name}</p>
            {badge(t.source)}
            <span className="text-[9px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-muted text-muted-foreground font-semibold">{t.status}</span>
          </div>
          <p className="text-[11px] uppercase tracking-wider text-muted-foreground mt-0.5">{t.category} · {t.type}</p>
          <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{t.description}</p>
        </div>
        {open ? <ChevronDown className="h-4 w-4 text-muted-foreground mt-1" /> : <ChevronRight className="h-4 w-4 text-muted-foreground mt-1" />}
      </button>
      {open && (
        <div className="px-4 pb-4 space-y-3 text-xs">
          <Section label="Template message" tbc={isTbc(t.templateMessage)}>
            <div className="flex items-start gap-2">
              <pre className="whitespace-pre-wrap font-sans flex-1">{t.templateMessage}</pre>
              {!isTbc(t.templateMessage) && (
                <button onClick={() => copy(t.templateMessage)} className="text-primary inline-flex items-center gap-1"><Copy className="h-3 w-3" />Copy</button>
              )}
            </div>
          </Section>
          <Section label="SOP / procedure" tbc={t.sopSteps.length === 1 && isTbc(t.sopSteps[0])}>
            <ol className="list-decimal pl-4 space-y-0.5">
              {t.sopSteps.map((s, i) => <li key={i}>{s}</li>)}
            </ol>
          </Section>
          {t.estimatedHours && (
            <Section label="Estimated time">{t.estimatedHours.low}–{t.estimatedHours.high}h</Section>
          )}
          <Section label="Pricing guidance" tbc={isTbc(t.pricingGuidance)}>{t.pricingGuidance || "—"}</Section>
          <Section label="Required tools" tbc={t.requiredTools.length === 1 && isTbc(t.requiredTools[0])}>
            {t.requiredTools.length ? t.requiredTools.join(" · ") : "—"}
          </Section>
          <Section label="Required materials" tbc={t.requiredMaterials.length === 1 && isTbc(t.requiredMaterials[0])}>
            {t.requiredMaterials.length ? t.requiredMaterials.join(" · ") : "—"}
          </Section>
          <Section label="Safety considerations" tbc={t.safetyConsiderations.length === 1 && isTbc(t.safetyConsiderations[0])}>
            <ul className="list-disc pl-4">
              {t.safetyConsiderations.map((s, i) => <li key={i}>{s}</li>)}
            </ul>
          </Section>
          <Section label="Internal notes" tbc={isTbc(t.internalNotes)}>{t.internalNotes}</Section>
          <Section label="Customer notes" tbc={isTbc(t.customerNotes)}>{t.customerNotes}</Section>
          <p className="text-[10px] text-muted-foreground pt-1 flex items-center justify-between">
            <span>Updated {new Date(t.updatedAt).toLocaleDateString()}</span>
            {onDelete && (
              <button onClick={onDelete} className="text-destructive inline-flex items-center gap-1"><Trash2 className="h-3 w-3" />Delete</button>
            )}
          </p>
        </div>
      )}
    </div>
  );
}

function Section({ label, tbc, children }: { label: string; tbc?: boolean; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-0.5">{label}</p>
      <div className={tbc ? "text-muted-foreground italic" : ""}>{children}</div>
    </div>
  );
}

function TaskLibraryPage() {
  const seed = useMemo(() => buildSeedTasks(), []);
  const { items: custom, remove } = useCustomTasks();
  const [query, setQuery] = useState("");
  const [cat, setCat] = useState<string>("All");
  const [src, setSrc] = useState<"all" | UnifiedTask["source"]>("all");
  const [addOpen, setAddOpen] = useState(false);

  const all = useMemo(() => [...custom, ...seed], [custom, seed]);
  const categories = useMemo(() => ["All", ...Array.from(new Set(all.map((t) => t.category))).sort()], [all]);

  const q = query.trim().toLowerCase();
  const filtered = useMemo(
    () => all.filter((t) => {
      if (cat !== "All" && t.category !== cat) return false;
      if (src !== "all" && t.source !== src) return false;
      if (!q) return true;
      return [t.name, t.category, t.description, t.templateMessage, t.sopSteps.join(" ")].join(" ").toLowerCase().includes(q);
    }),
    [all, cat, src, q],
  );

  const counts = {
    total: all.length,
    merged: all.filter((t) => t.source === "merged").length,
    sop: all.filter((t) => t.source === "library").length,
    tpl: all.filter((t) => t.source === "templates").length,
    user: all.filter((t) => t.source === "user").length,
  };

  return (
    <div className="pb-24">
      <PageHeader title="Task Library" subtitle="Unified SOPs + templates · one record per task" back="/more" />

      <div className="px-4 pt-3 space-y-3">
        <div className="grid grid-cols-4 gap-2 text-center">
          <Stat label="Total" value={counts.total} />
          <Stat label="Merged" value={counts.merged} />
          <Stat label="SOP-only" value={counts.sop} />
          <Stat label="Tpl-only" value={counts.tpl} />
        </div>

        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search tasks…"
            className="w-full rounded-xl border border-border bg-background pl-9 pr-3 py-2 text-sm"
          />
        </div>

        <div className="flex gap-2 overflow-x-auto -mx-4 px-4 pb-1 no-scrollbar">
          {(["all", "merged", "library", "templates", "user"] as const).map((s) => (
            <button
              key={s}
              onClick={() => setSrc(s)}
              className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-medium border ${src === s ? "gradient-primary text-primary-foreground border-transparent shadow-glow" : "bg-secondary border-border text-secondary-foreground"}`}
            >
              {s === "all" ? "All" : s === "library" ? "SOP" : s === "templates" ? "Template" : s === "user" ? "Custom" : "Merged"}
            </button>
          ))}
        </div>

        <div className="flex gap-2 overflow-x-auto -mx-4 px-4 pb-1 no-scrollbar">
          {categories.map((c) => (
            <button
              key={c}
              onClick={() => setCat(c)}
              className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-medium border ${cat === c ? "bg-foreground text-background border-transparent" : "bg-secondary border-border text-secondary-foreground"}`}
            >
              {c}
            </button>
          ))}
        </div>

        <p className="text-[11px] text-muted-foreground">{filtered.length} task{filtered.length === 1 ? "" : "s"}</p>

        <div className="space-y-2">
          {filtered.map((t) => (
            <TaskCard key={t.id} t={t} onDelete={t.source === "user" ? () => { remove(t.id); toast.success("Removed"); } : undefined} />
          ))}
          {filtered.length === 0 && (
            <p className="text-center text-sm text-muted-foreground py-12">No tasks match.</p>
          )}
        </div>
      </div>

      <FloatingAddButton label="Add task" onClick={() => setAddOpen(true)} />
      <AddTaskDialog open={addOpen} onOpenChange={setAddOpen} />
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="surface rounded-xl border border-border shadow-card py-2">
      <p className="text-base font-bold leading-none">{value}</p>
      <p className="text-[10px] uppercase tracking-wider text-muted-foreground mt-0.5">{label}</p>
    </div>
  );
}
