import { describe, expect, it } from 'vitest';
import { GENOME_SCENARIOS, replayScenario } from '@/modules/holon-genome';
import { FIT_CAMERA, gardenModel, wheelFactor, zoomGarden } from './garden-model';

describe('Genome Garden projection', () => {
  for (const scenario of GENOME_SCENARIOS) {
    it(`preserves snapshot identity and relationships: ${scenario.id}`, () => {
      for (const snapshot of replayScenario(scenario).snapshots) {
        const before = JSON.stringify(snapshot);
        const model = gardenModel(snapshot);
        expect(JSON.stringify(snapshot)).toBe(before);
        expect(model.forms.filter(n => n.kind === 'encounter').map(n => n.id)).toEqual(snapshot.encounters.map(e => `encounter:${e.id}`));
        expect(model.forms.filter(n => n.kind === 'name').map(n => n.id)).toEqual(snapshot.names.map(n => `name:${n.proposalId}`));
        expect(model.arcs.filter(a => a.id.startsWith('relationship:')).map(a => a.label)).toEqual(snapshot.relationships.map(r => r.relation));
        expect(new Set(model.forms.map(n => n.id)).size).toBe(model.forms.length);
        expect(model.forms).toEqual(gardenModel(snapshot).forms);
        expect(model.forms.filter(n => n.kind === 'return')).toHaveLength(snapshot.returnRecord ? 1 : 0);
      }
    });
  }
  it('keeps form positions stable through a replay', () => {
    const scenario = GENOME_SCENARIOS[4]!;
    const models = replayScenario(scenario).snapshots.map(gardenModel);
    const positions = new Map<string, {x:number;y:number}>();
    for (const model of models) for (const n of model.forms) {
      if (positions.has(n.id)) expect({x:n.x,y:n.y}).toEqual(positions.get(n.id));
      positions.set(n.id,{x:n.x,y:n.y});
    }
    expect(positions.size).toBeGreaterThan(4);
  });
});
describe('Garden camera', () => {
  it('preserves the world coordinate beneath the pointer', () => {
    const camera = { x: 23, y: -40, zoom: 1.2 }; const anchor = { x: 90, y: 150 };
    const after = zoomGarden(camera, 1.5, anchor);
    expect((anchor.x-after.x)/after.zoom).toBeCloseTo((anchor.x-camera.x)/camera.zoom);
    expect((anchor.y-after.y)/after.zoom).toBeCloseTo((anchor.y-camera.y)/camera.zoom);
  });
  it('bounds scale without moving at a scale boundary', () => {
    const after = zoomGarden(FIT_CAMERA, 100, {x:0,y:0});
    expect(after.zoom).toBe(4);
    expect(zoomGarden(after, 2, {x:35,y:60})).toEqual(after);
    expect(zoomGarden(FIT_CAMERA, 0.001, {x:0,y:0}).zoom).toBe(0.5);
  });
  it('scales smoothly by delta magnitude and normalizes wheel units', () => {
    expect(wheelFactor(1,0)).toBeGreaterThan(wheelFactor(100,0));
    expect(wheelFactor(1,1)).toBeCloseTo(wheelFactor(16,0));
    expect(wheelFactor(1,2)).toBeCloseTo(wheelFactor(100,0));
    expect(wheelFactor(0,0)).toBe(1);
  });
});
