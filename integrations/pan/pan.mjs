import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { randomBytes, createHash } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { appendFile, mkdir, readFile, stat, rename, unlink, writeFile } from 'node:fs/promises';
import { pipeline } from 'node:stream/promises';
import { Transform } from 'node:stream';
import { pathToFileURL } from 'node:url';

export const CONTRACT = 'PANSourceWitness/v1';
const kinds = new Set(['device-health', 'gmail-inventory', 'archive', 'solitaire-witness']);
const MAX_FILE = 10 * 1024 ** 3;
const safeDate = () => new Date().toISOString();
const sha = b => createHash('sha256').update(b).digest('hex');
const isPlain = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const isCount = v => Number.isSafeInteger(v) && v >= 0;
const defaultRoot = () => path.join(process.env.LOCALAPPDATA || os.homedir(), 'Endless', 'PAN', 'private');

export function deviceSample() {
  return {
    contract: 'PANDeviceHealth/v1', observedAt: safeDate(), platform: os.platform(),
    architecture: os.arch(), nodeVersion: process.version, logicalProcessors: os.cpus().length,
    totalMemoryBytes: os.totalmem(), freeMemoryBytes: os.freemem(), uptimeSeconds: Math.floor(os.uptime())
  };
}
export function mailboxInventory(input) {
  if (!isPlain(input) || !Array.isArray(input.labels) || !input.labels.length)
    throw new Error('Mailbox inventory requires source label counts');
  const allowed = new Set(['INBOX', 'SENT', 'DRAFT', 'SPAM', 'TRASH']);
  const labels = input.labels.map(l => {
    if (!isPlain(l) || !allowed.has(l.name) || !isCount(l.messagesTotal) ||
        !isCount(l.messagesUnread) || l.messagesUnread > l.messagesTotal)
      throw new Error('Invalid mailbox label counts');
    return { name: l.name, messagesTotal: l.messagesTotal, messagesUnread: l.messagesUnread };
  });
  if (new Set(labels.map(l => l.name)).size !== labels.length) throw new Error('Duplicate label');
  return { contract: 'PANMailboxInventory/v1', observedAt: safeDate(), source: 'Gmail personal account label metadata', labels,
    limitation: 'Inventory only; message bodies, attachments and messages not imported.' };
}

export class PrivateVault {
  constructor(root = defaultRoot()) {
    this.root = path.resolve(root); this.assets = path.join(this.root, 'assets');
    this.log = path.join(this.root, 'receipts.jsonl');
  }
  async init() { await mkdir(this.assets, { recursive: true, mode: 0o700 }); }
  async receipts() {
    await this.init();
    let data;
    try { data = await readFile(this.log, 'utf8'); } catch (e) { if (e.code === 'ENOENT') return []; throw e; }
    return data.split('\n').filter(Boolean).map(line => JSON.parse(line));
  }
  async record(kind, digest, size, summary) {
    if (!kinds.has(kind) || !/^[a-f0-9]{64}$/.test(digest) || !isCount(size) || size === 0)
      throw new Error('Source asset required');
    const assetPath = path.join(this.assets, digest);
    const info = await stat(assetPath);
    if (!info.isFile() || info.size !== size) throw new Error('Source asset is absent or has a different size');
    const prior = (await this.receipts()).find(r => r.kind === kind && r.sha256 === digest);
    if (prior) return prior;
    const receipt = { contract: CONTRACT, receiptId: randomBytes(16).toString('hex'), sourceAssetIds: ['sha256:' + digest],
      kind, observedAt: safeDate(), bytes: size, sha256: digest, summary, visibility: 'private-local' };
    await appendFile(this.log, JSON.stringify(receipt) + '\n', { mode: 0o600 });
    return receipt;
  }
  async captureDevice() {
    const sample = deviceSample();
    return this.storeJson('device-health', sample, { platform:sample.platform, nodeVersion:sample.nodeVersion,
      logicalProcessors:sample.logicalProcessors, totalMemoryBytes:sample.totalMemoryBytes,
      freeMemoryBytes:sample.freeMemoryBytes, uptimeSeconds:sample.uptimeSeconds });
  }
  async captureMailbox(input) {
    const inventory = mailboxInventory(input);
    return this.storeJson('gmail-inventory', inventory, { labels: inventory.labels, limitation: inventory.limitation });
  }
  async storeJson(kind, value, summary) {
    await this.init();
    const bytes = Buffer.from(JSON.stringify(value)); const digest = sha(bytes);
    try { await writeFile(path.join(this.assets,digest), bytes, { flag:'wx', mode:0o600 }); }
    catch(e) { if (e.code!=='EEXIST') throw e; }
    return this.record(kind,digest,bytes.length,summary);
  }
  // Explicit single-file import only: no recursive crawl, background harvesting or network upload.
  async importFile(file, kind = 'archive') {
    if (!['archive','solitaire-witness'].includes(kind)) throw new Error('Unsupported file source kind');
    const source = path.resolve(file);
    const info = await stat(source);
    if (!info.isFile() || info.size < 1 || info.size > MAX_FILE) throw new Error('Select a nonempty file no larger than 10 GiB');
    await this.init();
    const temp = path.join(this.assets, '.pending-' + randomBytes(16).toString('hex'));
    const hash = createHash('sha256'); let size = 0;
    try {
      await pipeline(createReadStream(source), new Transform({ transform(chunk, _, done) {
        size += chunk.length;
        if (size > MAX_FILE) return done(new Error('File exceeds import limit'));
        hash.update(chunk); done(null,chunk);
      }}), createWriteStream(temp,{flags:'wx', mode:0o600}));
      if (size !== info.size || size === 0) throw new Error('Source changed during import; retry');
      const digest = hash.digest('hex'); const target = path.join(this.assets,digest);
      try { const old = await stat(target); if (old.size !== size) throw new Error('Asset size mismatch'); await unlink(temp); }
      catch(e) { if(e.code!=='ENOENT') throw e; await rename(temp,target); }
      return this.record(kind,digest,size,{name:path.basename(source), imported:true});
    } catch(e) { await unlink(temp).catch(()=>{}); throw e; }
  }
}

const AXES = ['maturity','wisdom','capability','compassion'];
// An offer is not canon or a grant. The receiver must independently resolve
// its opaque grant against the Media Forge source custodian. No telemetry,
// mail, archive metadata or private IDs may be sent.
export function validateFederationOffer(input, now = Date.now()) {
  if (!isPlain(input) || input.contract !== 'PanGenomeFederationOffer/v1' ||
      typeof input.transferRef !== 'string' || !/^[A-Za-z0-9_-]{16,100}$/.test(input.transferRef) ||
      typeof input.destinationRef !== 'string' || !/^[A-Za-z0-9_-]{16,100}$/.test(input.destinationRef) ||
      typeof input.expiresAt !== 'string' || !Number.isFinite(Date.parse(input.expiresAt)) ||
      Date.parse(input.expiresAt) <= now || Date.parse(input.expiresAt) > now + 7*86400000 ||
      !Array.isArray(input.assessments) || !input.assessments.length || input.assessments.length > 4 ||
      input.ownerReviewed !== true) throw new Error('Missing bounded owner-reviewed genome offer');
  const keys = ['contract','transferRef','destinationRef','expiresAt','assessments','ownerReviewed'];
  if (Object.keys(input).some(k=>!keys.includes(k))) throw new Error('Offer includes forbidden fields');
  const selected = input.assessments.map(a => {
    if (!isPlain(a) || Object.keys(a).some(k=>!['axis','level'].includes(k)) ||
        !AXES.includes(a.axis) || !isCount(a.level)) throw new Error('Offer contains invalid or private fields');
    return {axis:a.axis,level:a.level};
  });
  if (new Set(selected.map(a=>a.axis)).size !== selected.length) throw new Error('Duplicate axis');
  return {contract:input.contract,transferRef:input.transferRef,destinationRef:input.destinationRef,expiresAt:input.expiresAt,
    assessments:selected,ownerReviewed:true};
}
export async function deliverFederationOffer(input, { endpoint, token, fetchImpl = fetch } = {}) {
  const offer = validateFederationOffer(input);
  if (typeof endpoint !== 'string' || typeof token !== 'string' || !token.trim()) throw new Error('Approved recipient configuration is required');
  const url = new URL(endpoint);
  if (url.protocol!=='https:' || url.username || url.password || url.hash || url.search ||
      url.pathname !== '/api/pan/genome-offers/v1') throw new Error('Only the configured HTTPS genome-offer receiver is supported');
  const response = await fetchImpl(url, { method:'POST',redirect:'error',signal:AbortSignal.timeout(10000),
    headers:{'content-type':'application/json','authorization':'Bearer '+token},body:JSON.stringify(offer) });
  if (!response.ok) throw new Error('Receiver did not acknowledge the offer');
  const ack = await response.json();
  if (!isPlain(ack) || ack.contract !== 'PanGenomeFederationOfferAck/v1' || ack.transferRef !== offer.transferRef ||
      ack.status !== 'staged_for_resolver') throw new Error('Receiver acknowledgement is not valid');
  return {transferRef:offer.transferRef,status:ack.status};
}
const page = token => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Personal Area Network</title><style>
:root{color-scheme:dark;font:16px/1.5 system-ui;background:#0d151b;color:#ecf3f4}body{max-width:1050px;margin:auto;padding:32px 20px}h1{font-size:clamp(32px,6vw,58px);letter-spacing:-.045em;margin:8px 0 0}h2{font-size:18px;margin:0 0 12px}.sub{color:#b1c5cb}header{padding:10px 0 22px;border-bottom:1px solid #283e45}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px;margin:24px 0}.card{padding:20px;border:1px solid #2b444a;border-radius:14px;background:#13252c}.n{font-size:30px;font-weight:700;color:#baf0cf}button{font:inherit;padding:10px 14px;color:#102c25;background:#a9e4c2;border:0;border-radius:8px;font-weight:650;cursor:pointer}button:disabled{opacity:.5}table{border-collapse:collapse;width:100%;font-size:14px}td,th{text-align:left;padding:12px 8px;border-bottom:1px solid #294049;overflow-wrap:anywhere}code{color:#a9e4c2}footer{color:#b1c5cb;margin-top:24px}.scroll{overflow:auto}.pill{color:#baf0cf}
</style></head><body><header><span class="pill">Private · Local only</span><h1>Personal Area Network</h1><p class="sub">Palace source custody. Your evidence stays on this device.</p></header><section class="grid"><article class="card"><h2>Source receipts</h2><div class="n" id="total">—</div><p class="sub">Asset-backed records</p></article><article class="card"><h2>Device health</h2><div class="n" id="health">—</div><button id="capture">Capture health sample</button><p id="captureState" role="status"></p></article><article class="card"><h2>Personal mailbox</h2><div class="n" id="gmail">—</div><p class="sub">Inbox count; message contents stay untouched</p></article><article class="card"><h2>Archive assets</h2><div class="n" id="archives">—</div><p class="sub">Explicitly selected files only</p></article></section><section class="card"><h2>Personhood genome</h2><div class="grid" id="axes"></div><p class="sub">Observations never assign levels. Cross-instance inheritance uses the Media Forge canonical resolver, not source activity.</p></section><section class="card" style="margin-top:16px"><h2>Source witness</h2><div class="scroll"><table><thead><tr><th>Source</th><th>Observed</th><th>Asset SHA-256</th><th>Bytes</th></tr></thead><tbody id="receipts"></tbody></table></div></section><footer>Remote federation: explicit reviewed offer only; no active remote recipient is asserted. No ambient screen, audio, location, or input collection.</footer><script>
const session=${JSON.stringify(token)};const el=id=>document.getElementById(id);const add=(parent,tag,content)=>{const n=document.createElement(tag);n.textContent=content;parent.append(n);return n};
for(const axis of ['Maturity','Wisdom','Capability','Compassion']){const b=add(el('axes'),'div','');add(b,'strong',axis);add(b,'p','Unassessed')}
async function refresh(){const r=await fetch('/api/status',{headers:{'X-PAN-Session':session}});if(!r.ok)throw new Error('Local status unavailable');const s=await r.json();el('total').textContent=s.receipts.length;const latest=k=>s.receipts.find(r=>r.kind===k);const d=latest('device-health');el('health').textContent=d?d.summary.logicalProcessors+' CPU threads':'No sample';const g=latest('gmail-inventory');el('gmail').textContent=g?.summary.labels.find(x=>x.name==='INBOX')?.messagesTotal?.toLocaleString()??'Not registered';el('archives').textContent=s.receipts.filter(x=>x.kind==='archive'||x.kind==='solitaire-witness').length;el('receipts').replaceChildren();for(const rec of s.receipts){const tr=add(el('receipts'),'tr','');for(const v of [rec.kind,rec.observedAt,rec.sha256,rec.bytes])add(tr,'td',v)}}
el('capture').onclick=async()=>{el('capture').disabled=true;try{const r=await fetch('/api/device-health',{method:'POST',headers:{'X-PAN-Session':session}});if(!r.ok)throw Error('Capture failed');await refresh();el('captureState').textContent='Source sample recorded'}catch(e){el('captureState').textContent=e.message}finally{el('capture').disabled=false}};refresh().catch(e=>el('captureState').textContent=e.message);
</script></body></html>`;

export function createPanServer(vault, port = 47321) {
  const session = randomBytes(32).toString('hex');
  const origin = 'http://127.0.0.1:'+port;
  return http.createServer(async (req,res)=>{
    res.setHeader('Cache-Control','no-store');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'");
    const send=(status,value)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(value));};
    try {
      if(req.headers.host!=='127.0.0.1:'+port) return send(403,{error:'Local host required'});
      if(req.method==='GET'&&req.url==='/'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});return res.end(page(session));}
      if(req.headers['x-pan-session']!==session) return send(403,{error:'Private session required'});
      if(req.method==='GET'&&req.url==='/api/status'){const all=await vault.receipts();return send(200,{receipts:all.reverse(),capture:'manual',federation:'not connected'});}
      if(req.method==='POST'&&req.url==='/api/device-health'){
        if(req.headers.origin!==origin) return send(403,{error:'Same-origin action required'});
        if(req.headers['content-length'] && req.headers['content-length']!=='0') return send(400,{error:'Unexpected body'});
        const receipt=await vault.captureDevice();return send(201,{receiptId:receipt.receiptId,assetId:receipt.sourceAssetIds[0]});
      }
      return send(404,{error:'Unknown route'});
    }catch(e){return send(500,{error:'Local source operation failed'});}
  });
}
async function main() {
  const [cmd,...args] = process.argv.slice(2); const vault = new PrivateVault();
  if(cmd==='health'){const r=await vault.captureDevice();console.log(JSON.stringify(r));}
  else if(cmd==='inventory'){const r=await vault.captureMailbox(JSON.parse(await readFile(args[0],'utf8')));console.log(JSON.stringify(r));}
  else if(cmd==='import'){const r=await vault.importFile(args[0],args[1]||'archive');console.log(JSON.stringify(r));}
  else if(cmd==='offer'){if(args[1]!=='--confirm-send')throw Error('Explicit --confirm-send needed');
    const result=await deliverFederationOffer(JSON.parse(await readFile(args[0],'utf8')),{endpoint:process.env.PAN_FEDERATION_ENDPOINT,token:process.env.PAN_FEDERATION_TOKEN});console.log(JSON.stringify(result));}
  else if(cmd==='serve'){const port=Number(args[0]||47321);if(!Number.isInteger(port)||port<1024||port>65535)throw Error('Invalid port');
    await vault.init();createPanServer(vault,port).listen(port,'127.0.0.1',()=>console.log('Private PAN: http://127.0.0.1:'+port));}
  else console.log('PAN commands: health | inventory <metadata.json> | import <selected-file> [archive|solitaire-witness] | serve [port] | offer <reviewed-offer.json> --confirm-send');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href)main().catch(e=>{console.error(e.message);process.exitCode=1;});
