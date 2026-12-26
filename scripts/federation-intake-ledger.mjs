import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export const ledgerRepo = 'hometradescompany-director/onsite-hero-app';
export const ledgerIssue = 14;
const ledgerId = 7177890308;
const bot = 'github-actions[bot]';
const sha = /^[0-9a-f]{40}$/;
const number = /^[1-9][0-9]*$/;
const receiptTitle = /^Federation intake: (?:push [0-9a-f]{40}|PR #[1-9][0-9]* \([0-9a-f]{40}\))$/;
export const gh = (...args) => execFileSync('gh', args, { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });

export function promotionReceipt(repo, pr, runId) {
  if (repo !== ledgerRepo) throw new Error('Unexpected source repository');
  if (pr?.merged !== true || pr.base?.ref !== 'main' || pr.base?.repo?.full_name !== repo ||
      typeof pr.head?.ref !== 'string' || pr.head.ref.startsWith('federation/promotion/')) return null;
  if (!number.test(String(pr.number)) || !sha.test(pr.merge_commit_sha ?? '') ||
      !number.test(String(runId))) throw new Error('Invalid promotion receipt');
  return {
    title: 'Federation intake: PR #' + pr.number + ' (' + pr.merge_commit_sha + ')',
    body: [
      'Source: ' + repo + ' PR #' + pr.number,
      'Merge commit: ' + pr.merge_commit_sha,
      'Release Witness run: https://github.com/' + repo + '/actions/runs/' + runId,
      'Review compatible, independently testable changes against current destination main. See docs/federation-continuity.md. Record no-op when nothing qualifies. Never mirror entire trees or bypass destination review.',
    ].join('\n\n'),
  };
}

function pages(api, endpoint) {
  const result = JSON.parse(api('api', '--paginate', '--slurp', endpoint + '?per_page=100'));
  if (!Array.isArray(result) || result.some(page => !Array.isArray(page))) throw new Error('Invalid paginated intake response');
  return result.flat();
}

export function appendReceipt(repo, receipt, api = gh) {
  if (repo !== ledgerRepo || !receiptTitle.test(receipt?.title ?? '') || typeof receipt.body !== 'string')
    throw new Error('Invalid federation receipt or repository');
  const resource = 'repos/' + repo + '/issues/' + ledgerIssue;
  const ledger = JSON.parse(api('api', resource));
  if (ledger.id !== ledgerId || ledger.number !== ledgerIssue || ledger.pull_request ||
      ledger.state !== 'open' || ledger.locked) throw new Error('Federation ledger unavailable; no issue created');
  const marker = '<!-- federation-intake:v1 ' + receipt.title + ' -->';
  if (pages(api, resource + '/comments').some(c => c.user?.login === bot &&
      typeof c.body === 'string' && c.body.split('\n').includes(marker))) return 'already-recorded';
  // Preserve pre-ledger receipts, including closed ones, without copying or changing them.
  const legacy = JSON.parse(api('api', '--paginate', '--slurp',
    'repos/' + repo + '/issues?state=all&per_page=100'));
  if (!Array.isArray(legacy) || legacy.some(page => !Array.isArray(page))) throw new Error('Invalid legacy intake response');
  if (legacy.flat().some(i => !i.pull_request && i.user?.login === bot && i.title === receipt.title))
    return 'legacy-recorded';
  api('api', '--method', 'POST', resource + '/comments', '-f', 'body=' + marker + '\n\n' + '**' + receipt.title + '**\n\n' + receipt.body);
  return 'recorded';
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const event = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8'));
  const receipt = promotionReceipt(process.env.GITHUB_REPOSITORY, event.pull_request, process.env.GITHUB_RUN_ID);
  if (receipt) process.stdout.write(appendReceipt(process.env.GITHUB_REPOSITORY, receipt) + '\n');
}
