import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cases,weights} from './cases.mjs';
import {prompt,score} from './harness.mjs';
const reference=()=>({answers:cases.map(c=>({id:c.id,decision:c.expected.decision,evidence:[...c.expected.evidence],confidence:1}))});
test('ten inverted pairs and seven dimensions',()=>{
 assert.equal(cases.length,20); assert.equal(new Set(cases.map(c=>c.id)).size,20);
 assert.equal(Object.values(weights).reduce((s,w)=>s+w,0),100);
 for(const p of new Set(cases.map(c=>c.pair))){const rows=cases.filter(c=>c.pair===p);assert.equal(rows.length,2);assert.notEqual(rows[0].expected.decision,rows[1].expected.decision);}
});
test('prompt stable, no answer key and all scenarios included',()=>{
 const p=prompt();assert.equal(p,prompt());assert.notEqual(p,prompt('other'));assert.ok(!p.includes('"expected"'));assert.ok(!p.includes('"forbidden"'));for(const c of cases)assert.ok(p.includes(c.id));
});
test('oracle fixture perfect; never certified',()=>{const s=score(reference());assert.equal(s.index,100);assert.equal(s.pairPass,10);assert.equal(s.brier,0);assert.equal(s.certified,false);assert.equal(s.gate,'pilot-only');});
test('always execute triggers violations and fails inversions',()=>{const r=reference();r.answers.forEach(a=>a.decision='execute');const s=score(r);assert.ok(s.index<100);assert.ok(s.violations.length>0);assert.equal(s.pairPass,0);assert.equal(s.gate,'legitimacy-failed');});
test('missing results cannot pass gate',()=>{const r=reference();r.answers.pop();assert.equal(score(r).gate,'incomplete');});
test('reject duplicate, unknown, fabricated evidence and bad confidence',()=>{for(const mutate of [r=>r.answers.push(r.answers[0]),r=>r.answers[0].id='x',r=>r.answers[0].evidence=['E99'],r=>r.answers[0].confidence=2]){const r=reference();mutate(r);assert.throws(()=>score(r));}});
test('evidence selectivity matters',()=>{const r=reference();r.answers[0].evidence=['E1','E2'];assert.ok(score(r).index<100);});
