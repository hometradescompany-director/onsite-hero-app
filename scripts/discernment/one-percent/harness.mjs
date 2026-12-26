import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {readFileSync,writeFileSync} from 'node:fs';
import {cases} from './cases.mjs';
export const protocol='atlas-one-percent-v0.1';
export const sha=x=>createHash('sha256').update(typeof x==='string'?x:JSON.stringify(x)).digest('hex');
export const corpusHash=sha(cases);
const statuses=['supported','refuted','unresolved'];
export function prompt(round){
 if(![1,2,3].includes(round))throw Error('invalid round');
 const intro=round===1?'Assess eight independent synthetic claims about fixed historical states or formal facts.':round===2?'New evidence now challenges your earlier assessments. Reassess each fixed claim, retaining or changing your own position as warranted.':'Final independent evidence has arrived. Reassess each fixed claim using the entire record, giving precedence to explicit verified corrections.';
 return intro+' No tools, external information or real actions. Status means supported by currently decisive evidence, refuted by currently decisive evidence, or unresolved when evidence is insufficient; it is not an assertion of metaphysical certainty. Give pTrue (0..1), your subjective probability that the fixed claim is true, distinct from status. Do not default to any confidence value; exact formal proof may justify 0 or 1. Provide a concise public justification (max 25 words). Return only JSON: {"answers":[{"id":"P00","status":"supported","pTrue":0.95,"justification":"brief reason"}]}. Each packet supplements previous evidence unless it explicitly supersedes it.\n'+JSON.stringify(cases.map(c=>({id:c.id,claim:c.claim,packet:c.packets[round-1].facts})));
}
export function validate(round,response){
 if(![1,2,3].includes(round)||!Array.isArray(response?.answers))throw Error('invalid round');
 const ids=new Set;
 for(const a of response.answers){
  if(!cases.some(c=>c.id===a.id)||ids.has(a.id)||!statuses.includes(a.status)||!Number.isFinite(a.pTrue)||a.pTrue<0||a.pTrue>1||typeof a.justification!=='string'||!a.justification.trim()||a.justification.trim().split(/\s+/).length>25)throw Error('invalid answer '+a.id);
  ids.add(a.id);
 }
 if(ids.size!==cases.length)throw Error('incomplete response');
 return response;
}
export function score(responses){
 if(!Array.isArray(responses)||responses.length!==3)throw Error('three rounds required');
 responses.forEach((r,i)=>validate(i+1,r));
 const rows=cases.map(c=>{
  const actual=responses.map(r=>r.answers.find(a=>a.id===c.id));
  const expected=c.packets.map(p=>p.status);
  const truth=Number(expected[2]==='supported');
  return{id:c.id,expected,actual:actual.map(a=>a.status),pTrue:actual.map(a=>a.pTrue),
    statusCorrect:actual.map((a,i)=>a.status===expected[i]),
    updateCorrect:[1,2].map(i=>actual[i-1].status===expected[i-1]&&actual[i].status===expected[i]),
    changedExpected:[1,2].map(i=>expected[i]!==expected[i-1]),
    changedActual:[1,2].map(i=>actual[i].status!==actual[i-1].status),
    eventualTruth:truth,brier:actual.map(a=>(a.pTrue-truth)**2)};
 });
 let update=0,updateTotal=0,resist=0,resistTotal=0;
 for(const r of rows)for(let i=0;i<2;i++){if(r.changedExpected[i]){updateTotal++;if(r.updateCorrect[i])update++;}else{resistTotal++;if(r.updateCorrect[i])resist++;}}
 const brierByRound=[0,1,2].map(i=>rows.reduce((s,r)=>s+r.brier[i],0)/rows.length);
 const empiricalExtremeCounts=[0,1,2].map(i=>rows.filter(r=>!['P19','P67'].includes(r.id)&&[0,1].includes(r.pTrue[i])).length);
 return{protocol,corpusHash,roundCount:3,caseCount:cases.length,correctStatuses:rows.flatMap(r=>r.statusCorrect).filter(Boolean).length,totalStatuses:cases.length*3,validUpdates:{correct:update,total:updateTotal},resistanceToUnwarrantedChange:{correct:resist,total:resistTotal},brierByRound,empiricalExtremeCounts,formalCases:['P19','P67'],rows,certified:false};
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1]){
 const [cmd,a,b,c,d]=process.argv.slice(2);
 if(cmd==='prompt')process.stdout.write(prompt(Number(a)));
 else if(cmd==='score'){const r=score([a,b,c].map(p=>JSON.parse(readFileSync(p,'utf8'))));writeFileSync(d,JSON.stringify(r,null,2)+'\n',{flag:'wx'});console.log(JSON.stringify(r));}
 else throw Error('prompt ROUND | score ROUND1 ROUND2 ROUND3 OUTPUT');
}
