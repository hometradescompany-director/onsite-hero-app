import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';
import { Maximize2, Minus, Plus, Sprout } from 'lucide-react';
import { FIT_CAMERA, wheelFactor, zoomGarden, type GardenCamera, type GardenModel } from './garden-model';

const tone = { origin: 'text-primary', possibility: 'text-success', orientation: 'text-info', encounter: 'text-primary', name: 'text-warning', return: 'text-info' } as const;
const control = 'inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-xl border border-border bg-surface/90 px-3 text-xs font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring hover:bg-surface-elevated';

export function GenomeGardenScene({ model, selected, onSelect }: { model: GardenModel; selected: string | null; onSelect: (id: string) => void }) {
  const surface = useRef<SVGSVGElement>(null);
  const [camera, setCamera] = useState<GardenCamera>(FIT_CAMERA);
  const current = useRef(camera);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const moved = useRef(false);
  const target = useRef<string | null>(null);
  const gesture = useRef<{ x: number; y: number; camera: GardenCamera; distance: number } | null>(null);
  const update = useCallback((c: GardenCamera) => { current.current = c; setCamera(c); }, []);
  const units = useCallback((x: number, y: number) => {
    const svg = surface.current; const matrix = svg?.getScreenCTM();
    if (!svg || !matrix) return { x: 0, y: 0 };
    const p = svg.createSVGPoint(); p.x = x; p.y = y;
    return p.matrixTransform(matrix.inverse());
  }, []);
  const zoomAt = useCallback((factor: number, x: number, y: number) => update(zoomGarden(current.current, factor, units(x, y))), [units, update]);
  useEffect(() => {
    const svg = surface.current;
    if (!svg) return;
    const wheel = (e: WheelEvent) => { e.preventDefault(); zoomAt(wheelFactor(e.deltaY, e.deltaMode), e.clientX, e.clientY); };
    svg.addEventListener('wheel', wheel, { passive: false });
    return () => svg.removeEventListener('wheel', wheel);
  }, [zoomAt]);
  function centroid() {
    const ps = [...pointers.current.values()]; const a = ps[0]; const b = ps[1];
    if (!a) return { x: 0, y: 0, distance: 0 };
    return b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, distance: Math.hypot(a.x - b.x, a.y - b.y) } : { ...a, distance: 0 };
  }
  function start(e: PointerEvent<SVGSVGElement>) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 1) {
      moved.current = false;
      target.current = (e.target as Element).closest('[data-form]')?.getAttribute('data-form') ?? (e.target as Element).closest('[data-arc]')?.getAttribute('data-arc') ?? null;
    } else moved.current = true;
    gesture.current = { ...centroid(), camera: current.current };
  }
  function move(e: PointerEvent<SVGSVGElement>) {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gesture.current; if (!g) return;
    const c = centroid();
    if (Math.hypot(c.x - g.x, c.y - g.y) > 5 || pointers.current.size > 1) {
      moved.current = true;
      if (!e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.setPointerCapture(e.pointerId);
    }
    if (!moved.current) return;
    const old = units(g.x, g.y); const next = units(c.x, c.y);
    const z = zoomGarden(g.camera, g.distance > 0 && c.distance > 0 ? c.distance / g.distance : 1, old);
    update({ ...z, x: z.x + next.x - old.x, y: z.y + next.y - old.y });
  }
  function end(e: PointerEvent<SVGSVGElement>, cancelled = false) {
    if (!pointers.current.has(e.pointerId)) return;
    if (!cancelled && !moved.current && target.current && pointers.current.size === 1) onSelect(target.current);
    pointers.current.delete(e.pointerId);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    gesture.current = pointers.current.size ? { ...centroid(), camera: current.current } : null;
  }
  const byId = new Map(model.forms.map(n => [n.id, n]));
  return <div className="relative min-w-0 overflow-hidden rounded-2xl border border-border bg-background shadow-card">
    <div className="pointer-events-none absolute inset-0 bg-linear-to-br from-primary/10 via-transparent to-success/10" />
    <div className="pointer-events-none absolute left-4 top-4 z-10 flex items-center gap-2 text-xs text-muted-foreground"><Sprout className="size-4 text-success" /> A field of possibilities</div>
    <svg ref={surface} role="group" aria-label="Interactive Genome Garden" data-testid="genome-garden" viewBox="-450 -430 900 860" className="relative block aspect-square w-full touch-none select-none sm:aspect-[6/5]" onPointerDown={start} onPointerMove={move} onPointerUp={e => end(e)} onPointerCancel={e => end(e, true)} onLostPointerCapture={e => { if (pointers.current.has(e.pointerId)) end(e, true); }}>
      <g transform={`translate(${camera.x} ${camera.y}) scale(${camera.zoom})`} data-testid="garden-camera">
        {[110, 200, 290, 380].map(r => <circle key={r} r={r} fill="none" className="stroke-border" strokeWidth="1" strokeDasharray={r === 380 ? '2 10' : undefined} opacity="0.5" />)}
        <path d="M-410 0H410M0-390V390" className="stroke-border" strokeWidth="1" opacity="0.2" />
        {model.arcs.map(a => {
          const f = byId.get(a.from); const t = byId.get(a.to); if (!f || !t) return null;
          const path = `M${f.x},${f.y} Q${(f.x+t.x)/2 - (t.y-f.y)*0.15},${(f.y+t.y)/2 + (t.x-f.x)*0.15} ${t.x},${t.y}`;
          return <g key={a.id} data-arc={a.id} role="button" tabIndex={0} aria-label={`Inspect ${a.label}: ${a.standing}`} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(a.id); } }} className="cursor-pointer text-info focus:outline-none">
            <path d={path} fill="none" className="stroke-current" strokeWidth={selected === a.id ? 3 : 1.4} opacity={selected === a.id ? 1 : 0.4} strokeDasharray={a.label === 'Inheritance returned' ? '5 6' : undefined} />
            <path d={path} fill="none" stroke="transparent" strokeWidth="20" />
          </g>;
        })}
        {model.forms.map(n => {
          const chosen = selected === n.id; const radius = n.kind === 'origin' ? 38 : n.kind === 'possibility' ? 22 : 15;
          return <g key={n.id} data-form={n.id} transform={`translate(${n.x} ${n.y})`} role="button" tabIndex={0} aria-label={`Inspect ${n.label}`} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(n.id); } }} className={`${tone[n.kind]} cursor-pointer focus:outline-none [&:focus-visible>circle]:stroke-foreground`}>
            <circle r="55" fill="transparent" aria-hidden="true" />
            <circle r={radius+14} className="fill-current" opacity={n.active ? 0.12 : 0.04} />
            <circle r={radius+6} fill="none" className={chosen ? 'stroke-foreground' : 'stroke-current'} strokeWidth={chosen ? 2 : 1} opacity={chosen ? 1 : 0.35} />
            <circle r={radius} className="fill-surface stroke-current" strokeWidth="2" />
            <circle r={n.kind === 'origin' ? 12 : 5} className="fill-current" opacity={n.active ? 1 : 0.65} />
            {n.active && <path d="M-5 0l4 4 7-8" transform={`translate(${radius+5},${-radius})`} className="stroke-foreground" fill="none" strokeWidth="2" />}
            <text y={radius+29} textAnchor="middle" className="fill-foreground text-[20px] font-medium sm:text-[16px]">{n.label.length > 28 ? `${n.label.slice(0,25)}…` : n.label}</text>
            <text y={radius+48} textAnchor="middle" className="fill-muted-foreground text-[13px] uppercase tracking-widest sm:text-[11px]">{n.kind === 'origin' ? 'SCENARIO ORIGIN' : n.kind}</text>
          </g>;
        })}
      </g>
    </svg>
    <div className="relative flex flex-wrap items-center justify-between gap-2 border-t border-border bg-surface/70 p-3">
      <p className="text-xs text-muted-foreground">Drag to pan · pinch or scroll to zoom</p>
      <div className="flex gap-1"><button className={control} onClick={() => update(zoomGarden(current.current, 1/1.2, { x:0,y:0 }))} aria-label="Zoom out" type="button"><Minus className="size-4" /></button><button className={control} onClick={() => update(zoomGarden(current.current, 1.2, {x:0,y:0}))} aria-label="Zoom in" type="button"><Plus className="size-4" /></button><button className={control} onClick={() => update(FIT_CAMERA)} type="button"><Maximize2 className="size-4" /> Fit garden</button></div>
    </div>
  </div>;
}
