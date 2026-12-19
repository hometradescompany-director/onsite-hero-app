import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const repo = 'hometradescompany-director/onsite-hero-app';
const origin = 'https://endless-technologies.tech';
const api = (path, paginate = false) => {
  const args = ['api', ...(paginate ? ['--paginate', '--slurp'] : []), 'repos/' + repo + '/' + path];
  return JSON.parse(execFileSync('gh', args, { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 }));
};
// Only retain the checkout SHA and numeric test/coverage results from hosted logs.
export function checkoutEvidence(log) {
  const clean = log.replace(/\x1b\[[\d;]*m/g, '');
  const checkout = /git log -1 --format=['"]?%H['"]?\r?\n[\dT:.\-]+Z ([0-9a-f]{40})\b/.exec(clean)?.[1] ?? null;
  const tests = /^\S+Z\s+Tests\s+(\d+) passed \((\d+)\)\s*$/m.exec(clean);
  const coverage = /ERROR: Coverage for lines \(([\d.]+)%\) does not meet global threshold \(([\d.]+)%\)/.exec(clean);
  return { checkout, passed: tests ? Number(tests[1]) : null, total: tests ? Number(tests[2]) : null,
    lineCoverage: coverage ? Number(coverage[1]) : null, threshold: coverage ? Number(coverage[2]) : null };
}
let logOptions;
function readJobEvidence(id) {
  try {
    logOptions ??= execFileSync('gh', ['api', '--help'], {encoding:'utf8'}).includes('--allow-escape-sequences')
      ? ['--allow-escape-sequences'] : [];
    const log = execFileSync('gh', ['api', ...logOptions, 'repos/'+repo+'/actions/jobs/'+id+'/logs'],
      { encoding: 'utf8', maxBuffer: 24 * 1024 * 1024, timeout: 30000, stdio:['ignore','pipe','pipe'] });
    return checkoutEvidence(log);
  } catch {
    return checkoutEvidence('');
  }
}
export function reconcile(previous, observations) {
  const byKey = new Map(previous.map(o => [o.key, o]));
  for (const observation of observations) {
    const existing = byKey.get(observation.key);
    if (existing && JSON.stringify(existing) !== JSON.stringify(observation)) {
      throw new Error('Conflicting observation: ' + observation.key);
    }
    byKey.set(observation.key, observation);
  }
  return [...byKey.values()];
}
export async function observeOrigin() {
  const at = new Date().toISOString();
  try {
    const response = await fetch(origin, { redirect: 'manual', signal: AbortSignal.timeout(10000) });
    let revision = null;
    if (response.status === 200 && response.headers.get('content-type')?.includes('text/html')) {
      const reader = response.body.getReader();
      const chunks = [];
      let bytes = 0;
      while (bytes < 131072) {
        const {done,value} = await reader.read();
        if (done) break;
        chunks.push(value.subarray(0, 131072 - bytes));
        bytes += value.length;
      }
      await reader.cancel();
      const html = Buffer.concat(chunks).toString();
      revision = /<html\b[^>]*\sdata-commit-sha=["']([0-9a-f]{40})["']/i.exec(html)?.[1] ?? null;
    }
    return {key:'http/'+at, at, source:origin, status:response.status, revision};
  } catch {
    return {key:'http/'+at, at, source:origin, status:null, revision:null};
  }
}
async function main() {
  const [number, output] = process.argv.slice(2);
  if (!/^[1-9]\d*$/.test(number) || !output) throw Error('Expected PR number and output path');
  const pr = api('pulls/'+number);
  if (!pr.merged_at || pr.base.ref !== 'main') throw Error('Requires a verified main merge');
  const identity = repo+'#'+number+'@'+pr.merge_commit_sha;
  const records = [{key:'merge/'+pr.merge_commit_sha, source:pr.html_url, at:pr.merged_at,
    author:pr.user.login, merger:pr.merged_by.login, head:pr.head.sha, revision:pr.merge_commit_sha}];
  const commits = api('pulls/'+number+'/commits?per_page=100',true).flat();
  const shas = [...new Set([...commits.map(c=>c.sha),pr.head.sha,pr.merge_commit_sha])];
  for (const sha of shas) {
    const runs = api('actions/runs?per_page=100&head_sha='+sha,true).flatMap(p=>p.workflow_runs);
    for (const run of runs) {
      if (run.event==='pull_request' && (run.pull_requests.length
          ? !run.pull_requests.some(p=>p.number===Number(number))
          : run.head_repository?.full_name!==pr.head.repo?.full_name || run.head_branch!==pr.head.ref)) continue;
      for(let attempt=1;attempt<=run.run_attempt;attempt++) {
        const jobs = api('actions/runs/'+run.id+'/attempts/'+attempt+'/jobs?per_page=100',true).flatMap(p=>p.jobs);
        for(const j of jobs.filter(j=>j.completed_at)) records.push({
          key:'job/'+j.id, at:j.completed_at, source:j.html_url, run:run.id, attempt,
          workflow:run.name, name:j.name, head:sha, ...readJobEvidence(j.id), conclusion:j.conclusion,
          failedSteps:(j.steps??[]).filter(s=>s.conclusion==='failure').map(s=>s.name)
        });
      }
      const artifacts=api('actions/runs/'+run.id+'/artifacts?per_page=100',true).flatMap(p=>p.artifacts);
      for(const a of artifacts) records.push({key:'artifact/'+a.id, at:a.created_at, run:run.id,
        source:'https://github.com/'+repo+'/actions/runs/'+run.id+'/artifacts/'+a.id,
        name:a.name,digest:a.digest??null});
    }
  }
  records.push(await observeOrigin());
  const observations=reconcile([],records);
  if(reconcile(observations,records).length!==observations.length) throw Error('Replay duplicated evidence');
  const receipt={schema:1,identity,observations,
    gaps:{editor:'Requires a dated Lovable project observation',runtimeLogs:'No provider log reference collected'}};
  const bytes=JSON.stringify(receipt,null,2)+'\n';
  writeFileSync(output,bytes);
  console.log(JSON.stringify({identity, observations:observations.length, replayAdded:0,
    sha256:createHash('sha256').update(bytes).digest('hex')}));
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) await main();
