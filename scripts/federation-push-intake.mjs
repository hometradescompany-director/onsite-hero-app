import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const sha = /^[0-9a-f]{40}$/;
const zero = '0'.repeat(40);

export function pushReceipt(repo, event, prs) {
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) throw new Error('Invalid repository');
  if (event.ref !== 'refs/heads/main' || event.deleted) return null;
  const { before, after, forced } = event;
  if (!sha.test(before ?? '') || !sha.test(after ?? '')) throw new Error('Invalid push range');
  if (after === zero || before === after) return null;
  if (!forced && prs.some(pr => pr.merged_at && pr.base?.ref === 'main' &&
      pr.base?.repo?.full_name === repo && pr.merge_commit_sha === after)) return null;
  return {
    title: 'Federation intake: push ' + after,
    body: [
      'Source: ' + repo + ' main',
      'After: ' + after,
      before === zero ? 'Base: new branch; establish a review baseline.' :
        'Range: https://github.com/' + repo + '/compare/' + before + '..' + after,
      forced ? 'Non-fast-forward: verify ancestry before selecting any change.' : '',
      'Review compatible changes against current destination main. No automatic code copy. See docs/federation-continuity.md.',
    ].filter(Boolean).join('\n\n'),
  };
}

const gh = (...args) => execFileSync('gh', args, { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });

function main() {
  const repo = process.env.GITHUB_REPOSITORY;
  const event = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8'));
  if (process.env.GITHUB_EVENT_NAME === 'workflow_dispatch') {
    if (process.env.GITHUB_REF !== 'refs/heads/main') throw new Error('Replay must run on main');
    event.ref = process.env.GITHUB_REF;
    event.before = event.inputs?.before;
    event.after = event.inputs?.after;
    if (!pushReceipt(repo, event, []) || event.before === zero) throw new Error('Invalid replay range');
    const state = (base, head) => gh('api', 'repos/' + repo + '/compare/' + base + '...' + head, '--jq', '.status').trim();
    if (state(event.before, event.after) !== 'ahead' ||
        !['ahead', 'identical'].includes(state(event.after, process.env.GITHUB_SHA)))
      throw new Error('Replay only accepts a reachable main fast-forward range');
  }
  if (!pushReceipt(repo, event, [])) return;
  const matches = JSON.parse(gh('api', '--paginate', '--slurp', 'repos/' + repo + '/commits/' + event.after + '/pulls?per_page=100')).flat();
  const receipt = pushReceipt(repo, event, matches);
  if (!receipt) return;
  const issues = gh('api', '--paginate', 'repos/' + repo + '/issues?state=all&per_page=100',
    '--jq', '.[] | select(.pull_request == null) | .title').split('\n');
  if (!issues.includes(receipt.title)) {
    process.stdout.write(gh('issue', 'create', '--repo', repo, '--title', receipt.title, '--body', receipt.body));
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
