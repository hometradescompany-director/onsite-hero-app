import { pageHead } from "@/lib/site";
import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { PageHeader } from "@/components/PageHeader";
import { store, useStore, uid, fmtMoney } from "@/lib/store";
import {
  LIBRARY_CATEGORIES, INTENT_TAGS, suggestTemplates,
  type LibraryTemplate, type LibraryCategory,
} from "@/lib/library";
import {
  BookOpen, Search, Plus, Copy, Power, ChevronDown, ChevronUp, Tags,
  Wand2, X, Save, Trash2, Sparkles,
} from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/_app/more/library")({
  head: () => pageHead("Smart library", "Library of reusable templates for quotes and job documents."), component: SmartLibraryPage });

function SmartLibraryPage() {
  const templates = useStore((s) => s.libraryTemplates);
  const [query, setQuery] = useState("");
  const [cat, setCat] = useState<LibraryCategory | "All">("All");
  const [openId, setOpenId] = useState<string | null>(null);
  const [editing, setEditing] = useState<LibraryTemplate | null>(null);
  const [intentDemoOpen, setIntentDemoOpen] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return templates.filter((t) => {
      if (cat !== "All" && t.category !== cat) return false;
      if (!q) return true;
      const hay = [t.name, t.clientDescription, ...t.keywords, ...t.intentTags].join(" ").toLowerCase();
      return hay.includes(q);
    });
  }, [templates, query, cat]);

  const suggestions = useMemo(
    () => (query.trim().length >= 2 ? suggestTemplates(query, templates, 3) : []),
    [query, templates],
  );

  const toggleActive = (id: string) => {
    store.set((s) => ({
      ...s,
      libraryTemplates: s.libraryTemplates.map((t) => (t.id === id ? { ...t, active: !t.active, updatedAt: Date.now() } : t)),
    }));
  };

  const duplicate = (tpl: LibraryTemplate) => {
    const copy: LibraryTemplate = { ...tpl, id: uid(), name: `${tpl.name} (copy)`, version: 1, updatedAt: Date.now() };
    store.set((s) => ({ ...s, libraryTemplates: [copy, ...s.libraryTemplates] }));
    toast.success("Template duplicated");
  };

  const remove = (id: string) => {
    store.set((s) => ({ ...s, libraryTemplates: s.libraryTemplates.filter((t) => t.id !== id) }));
    toast.success("Template removed");
  };

  const startNew = () => {
    const blank: LibraryTemplate = {
      id: uid(), name: "New template", category: "Other",
      keywords: [], intentTags: [], clientDescription: "", detailedScope: "",
      inclusions: [], exclusions: [], materialsAssumptions: "",
      accessRequirements: "", siteConditions: "",
      preparationSteps: [], sopSteps: [], qcChecklist: [], safetyNotes: [],
      warrantyNotes: "", limitations: "", optionalAddOns: [],
      priceTiers: [{ label: "Bronze", price: 0 }, { label: "Silver", price: 0 }, { label: "Gold", price: 0 }],
      labourHours: { low: 1, high: 2 }, skillLevel: "Tradesperson",
      toolsRequired: [], materialsList: [], internalNotes: "", customerEducationNotes: "",
      active: true, version: 1, updatedAt: Date.now(),
    };
    setEditing(blank);
  };

  return (
    <div>
      <PageHeader title="Smart Quote Library" subtitle="Trade reference guidance · user-reviewed templates" back="/more" />

      <div className="px-4 pt-4 space-y-4">
        <div className="surface rounded-2xl border border-border p-4 flex items-start gap-3">
          <div className="grid place-items-center h-10 w-10 rounded-xl gradient-primary text-primary-foreground shadow-glow shrink-0">
            <BookOpen className="h-5 w-5" />
          </div>
          <div className="text-sm">
            <p className="font-semibold">Suggested templates, not certified standards</p>
            <p className="text-muted-foreground text-xs mt-1">
              Use these as a starting point when quoting. Every suggestion is editable —
              review before sending to a customer. Wording here is trade reference guidance,
              not a guarantee of compliance.
            </p>
          </div>
        </div>

        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name, keyword, or describe a task…"
            className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-input border border-border text-sm"
          />
        </div>

        {suggestions.length > 0 && (
          <div className="surface rounded-2xl border border-primary/30 bg-primary/5 p-3">
            <p className="text-[11px] uppercase tracking-wider text-primary mb-2 flex items-center gap-1">
              <Wand2 className="h-3 w-3" /> Suggested library match
            </p>
            <div className="space-y-1.5">
              {suggestions.map((m) => (
                <button key={m.template.id} onClick={() => setOpenId(m.template.id)}
                  className="w-full text-left flex items-center justify-between gap-2 p-2 rounded-lg hover:bg-background/60">
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{m.template.name}</p>
                    <p className="text-[11px] text-muted-foreground truncate">{m.template.category}</p>
                  </div>
                  <ConfidenceBadge level={m.confidence} />
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="flex gap-2 overflow-x-auto -mx-4 px-4 pb-1 no-scrollbar">
          {(["All", ...LIBRARY_CATEGORIES] as const).map((c) => (
            <button key={c} onClick={() => setCat(c as any)}
              className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                cat === c ? "gradient-primary text-primary-foreground border-transparent" : "bg-secondary text-secondary-foreground border-border"
              }`}>
              {c}
            </button>
          ))}
        </div>

        <div className="flex gap-2">
          <button onClick={startNew}
            className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl gradient-primary text-primary-foreground text-sm font-semibold shadow-glow">
            <Plus className="h-4 w-4" /> New template
          </button>
          <button onClick={() => setIntentDemoOpen(true)}
            className="px-4 py-2.5 rounded-xl bg-secondary border border-border text-sm font-semibold inline-flex items-center gap-1.5">
            <Sparkles className="h-4 w-4 text-primary" /> Intent demo
          </button>
        </div>

        <div className="space-y-2 pb-8">
          {filtered.map((t) => (
            <TemplateCard key={t.id} tpl={t}
              open={openId === t.id}
              onToggle={() => setOpenId(openId === t.id ? null : t.id)}
              onEdit={() => setEditing(t)}
              onDuplicate={() => duplicate(t)}
              onToggleActive={() => toggleActive(t.id)}
              onRemove={() => remove(t.id)}
            />
          ))}
          {filtered.length === 0 && (
            <p className="text-center text-sm text-muted-foreground py-8">No templates match.</p>
          )}
        </div>
      </div>

      {editing && <EditorSheet tpl={editing} onClose={() => setEditing(null)} />}
      {intentDemoOpen && <IntentDemo onClose={() => setIntentDemoOpen(false)} />}
    </div>
  );
}

function ConfidenceBadge({ level }: { level: "high" | "medium" | "low" }) {
  const map = {
    high: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30",
    medium: "bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30",
    low: "bg-muted text-muted-foreground border-border",
  } as const;
  const label = level === "high" ? "High match" : level === "medium" ? "Medium" : "Needs review";
  return <span className={`shrink-0 text-[10px] font-semibold px-2 py-0.5 rounded-full border ${map[level]}`}>{label}</span>;
}

function TemplateCard({
  tpl, open, onToggle, onEdit, onDuplicate, onToggleActive, onRemove,
}: {
  tpl: LibraryTemplate; open: boolean;
  onToggle: () => void; onEdit: () => void; onDuplicate: () => void;
  onToggleActive: () => void; onRemove: () => void;
}) {
  return (
    <div className={`surface rounded-2xl border ${tpl.active ? "border-border" : "border-dashed border-border opacity-60"}`}>
      <button onClick={onToggle} className="w-full p-4 text-left flex items-start gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="font-semibold text-sm">{tpl.name}</p>
            {!tpl.active && <span className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground">inactive</span>}
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-primary/10 text-primary">v{tpl.version}</span>
          </div>
          <p className="text-[11px] text-muted-foreground mt-0.5">{tpl.category}</p>
          {tpl.priceTiers.length > 0 && (
            <p className="text-[11px] text-muted-foreground mt-1">
              {tpl.priceTiers.map((p) => `${p.label} ${fmtMoney(p.price)}`).join(" · ")}
            </p>
          )}
        </div>
        {open ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
      </button>

      {open && (
        <div className="px-4 pb-4 space-y-3 border-t border-border pt-3 text-sm">
          {tpl.clientDescription && <Block label="Client description">{tpl.clientDescription}</Block>}
          <List label="What's included" items={tpl.inclusions} />
          <List label="Exclusions" items={tpl.exclusions} />
          {tpl.materialsAssumptions && <Block label="Materials assumptions">{tpl.materialsAssumptions}</Block>}
          {tpl.accessRequirements && <Block label="Access requirements">{tpl.accessRequirements}</Block>}
          {tpl.siteConditions && <Block label="Site conditions">{tpl.siteConditions}</Block>}
          <List label="Preparation" items={tpl.preparationSteps} />
          <List label="SOP steps" items={tpl.sopSteps} ordered />
          <List label="Quality control" items={tpl.qcChecklist} />
          <List label="Safety" items={tpl.safetyNotes} />
          {tpl.warrantyNotes && <Block label="Warranty notes">{tpl.warrantyNotes}</Block>}
          {tpl.limitations && <Block label="Limitations">{tpl.limitations}</Block>}
          <List label="Optional add-ons" items={tpl.optionalAddOns} />

          {tpl.keywords.length > 0 && (
            <div>
              <p className="text-[11px] uppercase tracking-wider text-muted-foreground mb-1.5">Intent keywords</p>
              <div className="flex flex-wrap gap-1.5">
                {tpl.keywords.map((k) => (
                  <span key={k} className="text-[11px] px-2 py-0.5 rounded-full bg-secondary border border-border">{k}</span>
                ))}
              </div>
            </div>
          )}
          {tpl.intentTags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {tpl.intentTags.map((tag) => (
                <span key={tag} className="text-[11px] px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20 inline-flex items-center gap-1">
                  <Tags className="h-3 w-3" /> {tag}
                </span>
              ))}
            </div>
          )}

          {tpl.internalNotes && (
            <div className="rounded-xl bg-amber-500/5 border border-amber-500/20 p-3">
              <p className="text-[11px] uppercase tracking-wider text-amber-700 dark:text-amber-400 mb-1">Internal notes</p>
              <p className="text-xs">{tpl.internalNotes}</p>
            </div>
          )}

          <div className="flex flex-wrap gap-2 pt-1">
            <button onClick={onEdit} className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-primary/10 text-primary inline-flex items-center gap-1">
              <Save className="h-3.5 w-3.5" /> Edit
            </button>
            <button onClick={onDuplicate} className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-secondary border border-border inline-flex items-center gap-1">
              <Copy className="h-3.5 w-3.5" /> Duplicate
            </button>
            <button onClick={onToggleActive} className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-secondary border border-border inline-flex items-center gap-1">
              <Power className="h-3.5 w-3.5" /> {tpl.active ? "Mark inactive" : "Activate"}
            </button>
            <button onClick={onRemove} className="text-xs font-semibold px-3 py-1.5 rounded-lg text-destructive inline-flex items-center gap-1">
              <Trash2 className="h-3.5 w-3.5" /> Remove
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function Block({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-[11px] uppercase tracking-wider text-muted-foreground mb-1">{label}</p>
      <p className="text-sm">{children}</p>
    </div>
  );
}

function List({ label, items, ordered }: { label: string; items: string[]; ordered?: boolean }) {
  if (!items || items.length === 0) return null;
  return (
    <div>
      <p className="text-[11px] uppercase tracking-wider text-muted-foreground mb-1">{label}</p>
      {ordered ? (
        <ol className="list-decimal pl-5 space-y-0.5 text-sm">{items.map((it, i) => <li key={i}>{it}</li>)}</ol>
      ) : (
        <ul className="list-disc pl-5 space-y-0.5 text-sm">{items.map((it, i) => <li key={i}>{it}</li>)}</ul>
      )}
    </div>
  );
}

// ---------- Editor ----------

function EditorSheet({ tpl, onClose }: { tpl: LibraryTemplate; onClose: () => void }) {
  const [draft, setDraft] = useState<LibraryTemplate>(tpl);

  const save = () => {
    const updated = { ...draft, updatedAt: Date.now(), version: draft.id === tpl.id && tpl.name ? draft.version + (changed(draft, tpl) ? 1 : 0) : 1 };
    store.set((s) => {
      const exists = s.libraryTemplates.some((t) => t.id === updated.id);
      return {
        ...s,
        libraryTemplates: exists
          ? s.libraryTemplates.map((t) => (t.id === updated.id ? updated : t))
          : [updated, ...s.libraryTemplates],
      };
    });
    toast.success("Template saved");
    onClose();
  };

  const setList = (key: keyof LibraryTemplate) => (value: string) =>
    setDraft({ ...draft, [key]: value.split("\n").map((s) => s.trim()).filter(Boolean) } as LibraryTemplate);

  return (
    <div className="fixed inset-0 z-50 bg-black/60 grid place-items-end sm:place-items-center p-0 sm:p-4" onClick={onClose}>
      <div className="surface-elevated w-full sm:max-w-lg max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl border border-border" onClick={(e) => e.stopPropagation()}>
        <div className="sticky top-0 bg-background/95 backdrop-blur px-4 py-3 border-b border-border flex items-center justify-between">
          <p className="font-semibold">Edit template</p>
          <button aria-label="Close" onClick={onClose} className="p-1 -m-1 text-muted-foreground"><X className="h-5 w-5" /></button>
        </div>
        <div className="p-4 space-y-3">
          <Field label="Name">
            <input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              className="w-full px-3 py-2 rounded-lg bg-input border border-border text-sm" />
          </Field>
          <Field label="Category">
            <select value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value as LibraryCategory })}
              className="w-full px-3 py-2 rounded-lg bg-input border border-border text-sm">
              {LIBRARY_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </Field>
          <Field label="Keywords / intent triggers (comma-separated)">
            <input value={draft.keywords.join(", ")}
              onChange={(e) => setDraft({ ...draft, keywords: e.target.value.split(",").map((s) => s.trim()).filter(Boolean) })}
              className="w-full px-3 py-2 rounded-lg bg-input border border-border text-sm" />
          </Field>
          <Field label="Intent tags (comma-separated)">
            <input value={draft.intentTags.join(", ")}
              onChange={(e) => setDraft({ ...draft, intentTags: e.target.value.split(",").map((s) => s.trim()).filter(Boolean) as any })}
              className="w-full px-3 py-2 rounded-lg bg-input border border-border text-sm" />
            <p className="text-[10px] text-muted-foreground mt-1">
              Suggested: {INTENT_TAGS.slice(0, 6).join(" · ")}…
            </p>
          </Field>
          <Field label="Client-facing description">
            <textarea rows={3} value={draft.clientDescription} onChange={(e) => setDraft({ ...draft, clientDescription: e.target.value })}
              className="w-full px-3 py-2 rounded-lg bg-input border border-border text-sm" />
          </Field>
          <Field label="Inclusions (one per line)">
            <textarea rows={3} value={draft.inclusions.join("\n")} onChange={(e) => setList("inclusions")(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-input border border-border text-sm" />
          </Field>
          <Field label="Exclusions (one per line)">
            <textarea rows={3} value={draft.exclusions.join("\n")} onChange={(e) => setList("exclusions")(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-input border border-border text-sm" />
          </Field>
          <Field label="SOP steps (one per line)">
            <textarea rows={4} value={draft.sopSteps.join("\n")} onChange={(e) => setList("sopSteps")(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-input border border-border text-sm" />
          </Field>
          <Field label="Quality-control checklist (one per line)">
            <textarea rows={3} value={draft.qcChecklist.join("\n")} onChange={(e) => setList("qcChecklist")(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-input border border-border text-sm" />
          </Field>
          <Field label="Safety notes (one per line)">
            <textarea rows={3} value={draft.safetyNotes.join("\n")} onChange={(e) => setList("safetyNotes")(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-input border border-border text-sm" />
          </Field>
          <Field label="Warranty notes">
            <textarea rows={2} value={draft.warrantyNotes} onChange={(e) => setDraft({ ...draft, warrantyNotes: e.target.value })}
              className="w-full px-3 py-2 rounded-lg bg-input border border-border text-sm" />
          </Field>
          <Field label="Internal notes (not shown to customer)">
            <textarea rows={2} value={draft.internalNotes} onChange={(e) => setDraft({ ...draft, internalNotes: e.target.value })}
              className="w-full px-3 py-2 rounded-lg bg-input border border-border text-sm" />
          </Field>

          <div>
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground mb-1.5 px-1">Suggested price tiers</p>
            <div className="space-y-2">
              {draft.priceTiers.map((p, i) => (
                <div key={i} className="grid grid-cols-[80px_100px_1fr] gap-2">
                  <select value={p.label} onChange={(e) => {
                    const tiers = [...draft.priceTiers]; tiers[i] = { ...p, label: e.target.value as any };
                    setDraft({ ...draft, priceTiers: tiers });
                  }} className="px-2 py-2 rounded-lg bg-input border border-border text-xs">
                    <option>Bronze</option><option>Silver</option><option>Gold</option>
                  </select>
                  <input type="number" value={p.price} onChange={(e) => {
                    const tiers = [...draft.priceTiers]; tiers[i] = { ...p, price: Number(e.target.value) };
                    setDraft({ ...draft, priceTiers: tiers });
                  }} className="px-2 py-2 rounded-lg bg-input border border-border text-xs" />
                  <input placeholder="note" value={p.note ?? ""} onChange={(e) => {
                    const tiers = [...draft.priceTiers]; tiers[i] = { ...p, note: e.target.value };
                    setDraft({ ...draft, priceTiers: tiers });
                  }} className="px-2 py-2 rounded-lg bg-input border border-border text-xs" />
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="sticky bottom-0 bg-background/95 backdrop-blur p-3 border-t border-border flex gap-2">
          <button onClick={onClose} className="flex-1 py-2.5 rounded-xl bg-secondary border border-border text-sm font-semibold">Cancel</button>
          <button onClick={save} className="flex-1 py-2.5 rounded-xl gradient-primary text-primary-foreground text-sm font-semibold shadow-glow">Save template</button>
        </div>
      </div>
    </div>
  );
}

function changed(a: LibraryTemplate, b: LibraryTemplate) {
  return JSON.stringify({ ...a, updatedAt: 0, version: 0 }) !== JSON.stringify({ ...b, updatedAt: 0, version: 0 });
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="text-[11px] uppercase tracking-wider text-muted-foreground mb-1 block px-1">{label}</span>
      {children}
    </label>
  );
}

// ---------- Intent demo ----------

function IntentDemo({ onClose }: { onClose: () => void }) {
  const templates = useStore((s) => s.libraryTemplates);
  const [input, setInput] = useState("leak roof tile");
  const matches = useMemo(() => suggestTemplates(input, templates, 5), [input, templates]);
  const examples = ["leak roof tile", "downpipe blocked", "garage wall", "replace fascia", "pressure wash driveway"];

  return (
    <div className="fixed inset-0 z-50 bg-black/60 grid place-items-center p-4" onClick={onClose}>
      <div className="surface-elevated rounded-2xl border border-border max-w-md w-full max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="sticky top-0 bg-background/95 backdrop-blur px-4 py-3 border-b border-border flex items-center justify-between">
          <p className="font-semibold">Intent recognition demo</p>
          <button aria-label="Close" onClick={onClose} className="p-1 -m-1 text-muted-foreground"><X className="h-5 w-5" /></button>
        </div>
        <div className="p-4 space-y-3">
          <input value={input} onChange={(e) => setInput(e.target.value)}
            placeholder="Type a rough line item…"
            className="w-full px-3 py-2.5 rounded-xl bg-input border border-border text-sm" />
          <div className="flex flex-wrap gap-1.5">
            {examples.map((e) => (
              <button key={e} onClick={() => setInput(e)} className="text-[11px] px-2 py-1 rounded-full bg-secondary border border-border">{e}</button>
            ))}
          </div>
          <div className="space-y-1.5">
            {matches.length === 0 && <p className="text-xs text-muted-foreground py-2">No matches yet — try a different phrase.</p>}
            {matches.map((m) => (
              <div key={m.template.id} className="surface rounded-xl border border-border p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold">{m.template.name}</p>
                  <ConfidenceBadge level={m.confidence} />
                </div>
                <p className="text-[11px] text-muted-foreground mt-0.5">{m.template.category}</p>
                {m.matchedKeywords.length > 0 && (
                  <p className="text-[10px] text-muted-foreground mt-1">matched: {m.matchedKeywords.join(", ")}</p>
                )}
              </div>
            ))}
          </div>
          <p className="text-[11px] text-muted-foreground">
            Matches are based on keywords and token overlap. Always review and edit before
            applying to a quote.
          </p>
        </div>
      </div>
    </div>
  );
}
