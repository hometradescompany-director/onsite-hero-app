import { useMemo, useState } from 'react';
import { ArrowUpRight, Leaf } from 'lucide-react';
import type { HolonGenomeSnapshot } from '@/modules/holon-genome';
import { GenomeGardenScene } from './GenomeGardenScene';
import { gardenModel } from './garden-model';

export function GenomeGarden({ snapshot, scenarioId }: { snapshot: HolonGenomeSnapshot; scenarioId: string }) {
  const model = useMemo(() => gardenModel(snapshot), [snapshot]);
  const [selection, setSelection] = useState<string | null>(null);
  const form = model.forms.find(n => n.id === selection) ?? (selection ? undefined : model.forms[0]);
  const arc = model.arcs.find(a => a.id === selection);
  const details = form?.detail ?? (arc ? [['Relationship', arc.label], ['Standing', arc.standing], ['From', arc.from], ['To', arc.to]] : []);
  return <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1fr)_18rem]">
    <GenomeGardenScene key={scenarioId} model={model} selected={form?.id ?? arc?.id ?? null} onSelect={setSelection} />
    <aside aria-label="Garden inspector" className="min-w-0 rounded-2xl border border-border bg-surface p-4 shadow-card">
      <div className="mb-4 flex items-center gap-2 text-xs font-medium uppercase tracking-widest text-success"><Leaf className="size-4" /> Field notes</div>
      <h3 className="text-lg font-semibold text-foreground" aria-live="polite">{form?.label ?? arc?.label ?? 'Select a form'}</h3>
      <p className="mb-4 mt-1 text-xs text-muted-foreground">{form?.kind ?? (arc ? 'Relationship trace' : 'That form is not present at this step.')}</p>
      <dl className="space-y-3">{details.map(([label, value]) => <div key={label}><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-1 break-words text-sm text-foreground">{value || 'None recorded'}</dd></div>)}</dl>
      <details className="mt-5 border-t border-border pt-4" open><summary className="cursor-pointer text-xs font-semibold text-foreground">Explore recorded forms</summary><div className="mt-2 flex flex-wrap gap-1">{model.forms.map(n => <button type="button" key={n.id} onClick={() => setSelection(n.id)} aria-pressed={form?.id === n.id} className="min-h-11 rounded-xl border border-border px-3 py-2 text-left text-xs text-foreground hover:bg-accent aria-pressed:border-primary aria-pressed:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{n.label}</button>)}</div></details>
      <details className="mt-3"><summary className="cursor-pointer text-xs font-semibold text-foreground">Explore traces ({model.arcs.length})</summary><div className="mt-2 space-y-1">{model.arcs.map(a => <button type="button" key={a.id} onClick={() => setSelection(a.id)} aria-pressed={arc?.id === a.id} className="flex min-h-11 w-full items-center gap-2 rounded-xl border border-border px-3 py-2 text-left text-xs text-foreground aria-pressed:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><ArrowUpRight className="size-3 shrink-0" />{a.label} · {model.forms.find(n => n.id === a.to)?.label}</button>)}</div></details>
    </aside>
  </div>;
}
