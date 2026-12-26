import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import { createHash } from 'node:crypto';
import { PrivateVault, deviceSample, mailboxInventory, createPanServer, validateFederationOffer, deliverFederationOffer } from './pan.mjs';
async function temp(t) {const root=await mkdtemp(path.join(os.tmpdir(),'pan-test-'));t.after(()=>rm(root,{recursive:true,force:true}));return root;}
test('live device health is limited to operational metrics, with retained exact source bytes',async t=>{
  const vault=new PrivateVault(await temp(t));
  const r=await vault.captureDevice();
  assert.equal(r.kind,'device-health');
  const bytes=await readFile(path.join(vault.assets,r.sha256));
  assert.equal(createHash('sha256').update(bytes).digest('hex'),r.sha256);
  assert.deepEqual(r.sourceAssetIds,['sha256:'+r.sha256]);
  assert.deepEqual(Object.keys(JSON.parse(bytes)).sort(),['contract','observedAt','architecture','platform','nodeVersion','logicalProcessors','totalMemoryBytes','freeMemoryBytes','uptimeSeconds'].sort());
  assert.ok(deviceSample().totalMemoryBytes>0);
});
test('Gmail inventory validates counts and strips unknown fields and message content',async t=>{
  const v=new PrivateVault(await temp(t));
  const r=await v.captureMailbox({email:'private@example.test',labels:[{name:'INBOX',messagesTotal:10,messagesUnread:5,body:'private message'}]});
  const s=await readFile(path.join(v.assets,r.sha256),'utf8');
  assert.ok(!s.includes('private@example')&&!s.includes('private message'));
  assert.equal(r.summary.labels[0].messagesTotal,10);
  assert.throws(()=>mailboxInventory({labels:[{name:'INBOX',messagesTotal:2,messagesUnread:3}]}));
});
test('explicit archive import retains bytes, deduplicates and refuses non-files',async t=>{
  const dir=await temp(t);const vault=new PrivateVault(path.join(dir,'vault'));const p=path.join(dir,'archive.mbox');
  await writeFile(p,'private archive body');
  const a=await vault.importFile(p), b=await vault.importFile(p);
  assert.equal(a.receiptId,b.receiptId);assert.equal((await vault.receipts()).length,1);
  assert.equal(await readFile(path.join(vault.assets,a.sha256),'utf8'),'private archive body');
  await assert.rejects(vault.importFile(dir));
  await assert.rejects(vault.record('archive','a'.repeat(64),3,{}));
});
test('private UI has local session and same-origin explicit capture gates; raw assets are not served',async t=>{
  const vault=new PrivateVault(await temp(t));
  const probe=net.createServer();await new Promise(r=>probe.listen(0,'127.0.0.1',r));const port=probe.address().port;await new Promise(r=>probe.close(r));
  const server=createPanServer(vault,port);await new Promise(r=>server.listen(port,'127.0.0.1',r));t.after(()=>new Promise(r=>server.close(r)));
  const base='http://127.0.0.1:'+port;
  assert.equal((await fetch(base+'/api/status')).status,403);
  const html=await (await fetch(base)).text();
  const token=html.match(/const session="([a-f0-9]+)"/)[1];const headers={'X-PAN-Session':token};
  assert.equal((await fetch(base+'/api/device-health',{method:'POST',headers:{...headers,Origin:'https://other.example'}})).status,403);
  assert.equal((await fetch(base+'/api/device-health',{method:'POST',headers:{...headers,Origin:base}})).status,201);
  const data=await (await fetch(base+'/api/status',{headers})).json();
  assert.equal(data.receipts.length,1);assert.equal(data.federation,'not connected');
  assert.equal((await fetch(base+'/assets/'+data.receipts[0].sha256,{headers})).status,404);
});
const offer=()=>({contract:'PanGenomeFederationOffer/v1',transferRef:'opaque-transfer-1234',destinationRef:'opaque-receiver-1234',expiresAt:new Date(Date.now()+3600000).toISOString(),assessments:[{axis:'wisdom',level:2}],ownerReviewed:true});
test('federation refuses private payloads, unknown axes, duplicate and expired offers',()=>{
  assert.throws(()=>validateFederationOffer({...offer(),email:'secret'}));
  assert.throws(()=>validateFederationOffer({...offer(),ownerReviewed:false}));
  assert.throws(()=>validateFederationOffer({...offer(),expiresAt:'2020-01-01T00:00:00Z'}));
  assert.throws(()=>validateFederationOffer({...offer(),assessments:[{axis:'wisdom',level:2,sourceAssetIds:['private']}]}));
  assert.throws(()=>validateFederationOffer({...offer(),assessments:[{axis:'wisdom',level:2},{axis:'wisdom',level:4}]}));
});
test('explicit transport uses configured HTTPS recipient and validates only a staged acknowledgement',async()=>{
  const input=offer();let transmitted;const config={endpoint:'https://recipient.example/api/pan/genome-offers/v1',token:'test-only',
    fetchImpl:async(url,options)=>{transmitted=JSON.parse(options.body);assert.equal(options.redirect,'error');return new Response(JSON.stringify({contract:'PanGenomeFederationOfferAck/v1',transferRef:input.transferRef,status:'staged_for_resolver'}));}};
  assert.equal((await deliverFederationOffer(input,config)).status,'staged_for_resolver');
  assert.deepEqual(transmitted,input);
  await assert.rejects(deliverFederationOffer(input,{...config,endpoint:'http://recipient.example/api/pan/genome-offers/v1'}));
  await assert.rejects(deliverFederationOffer(input,{...config,fetchImpl:async()=>new Response(JSON.stringify({contract:'wrong'}))}));
});
