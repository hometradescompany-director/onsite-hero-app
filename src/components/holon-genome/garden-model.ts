import type { HolonGenomeSnapshot } from '@/modules/holon-genome';

export type GardenKind = 'origin' | 'possibility' | 'orientation' | 'encounter' | 'name' | 'return';
export interface GardenForm {
  id: string; label: string; kind: GardenKind; x: number; y: number;
  active: boolean; detail: readonly [string, string][];
}
export interface GardenArc { id: string; from: string; to: string; label: string; standing: string; }
export interface GardenModel { forms: GardenForm[]; arcs: GardenArc[]; }

function point(id: string, radius: number) {
  let hash = 2166136261;
  for (const c of id) hash = Math.imul(hash ^ c.charCodeAt(0), 16777619) >>> 0;
  hash = Math.imul(hash ^ (hash >>> 16), 0x85ebca6b) >>> 0;
  hash = Math.imul(hash ^ (hash >>> 13), 0xc2b2ae35) >>> 0;
  hash = (hash ^ (hash >>> 16)) >>> 0;
  const angle = (hash % 360) * Math.PI / 180;
  return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius };
}
/** Geometry only: never edits a snapshot or invents a domain relationship. */
export function gardenModel(s: HolonGenomeSnapshot): GardenModel {
  const origin = `origin:${s.genomeId}`;
  const forms: GardenForm[] = [{ id: origin, label: s.field.label, kind: 'origin', x: 0, y: 0, active: true,
    detail: [['Identity', s.genomeId], ['Field', s.field.id], ['Standing', 'Synthetic scenario']] }];
  const arcs: GardenArc[] = [];
  for (const p of s.field.possibilities) {
    const id = `possibility:${p.id}`;
    forms.push({ id, label: p.label, kind: 'possibility', ...point(id, 140),
      active: s.focus.kind === 'allocated' && s.focus.possibilityId === p.id,
      detail: [['Reference', p.id], ['Focus', s.focus.kind === 'allocated' && s.focus.possibilityId === p.id ? 'Allocated' : 'Not allocated']] });
    arcs.push({ id: `field:${p.id}`, from: origin, to: id, label: 'Field possibility', standing: 'Declared in scenario' });
  }
  for (const o of s.orientations) {
    const id = `orientation:${o.id}`;
    forms.push({ id, label: o.attractor, kind: 'orientation', ...point(id, 245), active: false,
      detail: [['Reference', o.id], ['Register', o.register], ['Standing', o.standing], ['Inherited from', o.inheritedFromRefs.join(', ')], ['Provenance', o.provenanceRefs.join(', ')], ['Event', o.eventId]] });
    arcs.push({ id: `inherited:${o.id}`, from: origin, to: id, label: 'Inherited orientation', standing: o.standing });
  }
  for (const e of s.encounters) {
    const id = `encounter:${e.id}`;
    forms.push({ id, label: e.withRef, kind: 'encounter', ...point(id, 235), active: false,
      detail: [['Reference', e.id], ['With', e.withRef], ['Description', e.description], ['Event', e.eventId]] });
    for (const r of s.relationships.filter(r => r.fromEncounterId === e.id)) {
      arcs.push({ id: `relationship:${r.id}`, from: origin, to: id, label: r.relation, standing: r.standing });
    }
  }
  for (const n of s.names) {
    const id = `name:${n.proposalId}`;
    forms.push({ id, label: n.name, kind: 'name', ...point(id, 315), active: n.disposition === 'accepted',
      detail: [['Proposal', n.proposalId], ['Disposition', n.disposition], ['Proposed by', n.proposedByRef], ['History', n.history.map(h => `${h.disposition}: ${h.name}`).join(' → ')], ['Successor', n.successorProposalId ?? 'None']] });
    arcs.push({ id: `naming:${n.proposalId}`, from: origin, to: id, label: 'Naming record', standing: n.disposition });
  }
  if (s.returnRecord) {
    const r = s.returnRecord; const id = `return:${r.eventId}`;
    forms.push({ id, label: 'Inheritance returns', kind: 'return', ...point(id, 330), active: false,
      detail: [['Cause', r.cause], ['Returns to', r.returnsToRef], ['Inheritance', r.inheritance.join('; ') || 'None'], ['Thread', r.lineage.threadId], ['Event', r.eventId], ['Sameness', 'Unknown']] });
    arcs.push({ id: `returned:${r.eventId}`, from: origin, to: id, label: 'Inheritance returned', standing: 'Recorded in scenario' });
  }
  return { forms, arcs };
}
export interface GardenCamera { x: number; y: number; zoom: number; }
export const FIT_CAMERA: GardenCamera = { x: 0, y: 0, zoom: 1 };
/** Anchor is in untransformed SVG units; preserves the point beneath the gesture. */
export function zoomGarden(c: GardenCamera, factor: number, anchor: { x: number; y: number }): GardenCamera {
  const zoom = Math.max(0.5, Math.min(4, c.zoom * factor));
  const k = zoom / c.zoom;
  return { zoom, x: anchor.x - (anchor.x - c.x) * k, y: anchor.y - (anchor.y - c.y) * k };
}
export function wheelFactor(delta: number, mode: number) {
  return Math.exp(-delta * (mode === 1 ? 16 : mode === 2 ? 100 : 1) * 0.0015);
}
