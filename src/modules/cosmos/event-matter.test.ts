import {describe,it,expect} from 'vitest';import {projectOrbitMatter} from './event-matter';
const row=(id:string)=>({id,name:'fixture.changed',pillar:'Intelligence',occurred_at:'2026-10-07T01:00:00Z',cell_kind:'fixture',cell_id:'opaque:cell',actor_user_id:null});
describe('event matter is a projection over the existing spine',()=>{
 it('one source event is one atom without invented recording time or actor',()=>{const p=projectOrbitMatter([row('a')]);expect(p.atoms[0].id).toBe('a');expect(p.atoms[0].recordedAt).toBeNull();expect(p.atoms[0].actorRef).toBeNull();expect(p.absences.recordingTime).toBe('not_selected_by_source');expect(p.grantsAuthority).toBe(false);});
 it('groups subject membership but does not infer causal bonds',()=>{const p=projectOrbitMatter([row('a'),row('b')]);expect(p.subjectGroups[0].eventIds).toEqual(['a','b']);expect(p.bonds).toEqual([]);expect(p.subjectGroups[0].meaning).toBe('same_subject_not_causation');});
 it('reordering source rows leaves atom identities and grouping stable',()=>{expect(projectOrbitMatter([row('b'),row('a')])).toEqual(projectOrbitMatter([row('a'),row('b')]));});
 it('unknown subject stays unbound instead of manufacturing a cell',()=>{const p=projectOrbitMatter([{...row('a'),cell_id:null}]);expect(p.subjectGroups).toHaveLength(0);expect(p.unboundEventIds).toEqual(['a']);});
 it('duplicate identities and oversized source scope are refused',()=>{expect(()=>projectOrbitMatter([row('a'),row('a')])).toThrow();expect(()=>projectOrbitMatter(Array.from({length:5001},(_,i)=>row(String(i))))).toThrow();});
});
