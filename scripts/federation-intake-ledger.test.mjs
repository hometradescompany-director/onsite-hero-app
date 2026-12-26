import { test } from 'node:test';
import assert from 'node:assert/strict';
import { appendReceipt, ledgerRepo, promotionReceipt } from './federation-intake-ledger.mjs';
import { pushReceipt } from './federation-push-intake.mjs';

const repo = ledgerRepo;
const before = '1'.repeat(40);
const after = '2'.repeat(40);
const pr = { number: 35, merged: true, base: { ref: 'main', repo: { full_name: repo } }, head: { ref: 'integration/pan' }, merge_commit_sha: after };
const push = pushReceipt(repo, { ref: 'refs/heads/main', before, after }, []);
const promotion = promotionReceipt(repo, pr, '123456');
const bot = { login: 'github-actions[bot]' };
function fake({ ledger = {}, comments = [], issues = [], failRead = false } = {}) {
  const writes = [];
  const api = (...args) => {
    if (args.includes('POST')) {
      writes.push(args);
      comments.push({ user: bot, body: args.at(-1).slice(5) });
      return '{}';
    }
    if (args.includes('--slurp')) {
      if (failRead) throw new Error('read failed');
      return JSON.stringify(args.at(-1).includes('/comments?') ? [[], comments] : [[], issues]);
    }
    return JSON.stringify({ id: 7177890308, number: 14, state: 'open', locked: false, ...ledger });
  };
  return { api, writes };
}
test('distinct push and PR receipts append to one issue, never create issues', () => {
  const { api, writes } = fake();
  assert.equal(appendReceipt(repo, push, api), 'recorded');
  assert.equal(appendReceipt(repo, promotion, api), 'recorded');
  assert.equal(writes.length, 2);
  for (const w of writes) assert.equal(w[3], 'repos/' + repo + '/issues/14/comments');
  assert.match(writes[1].at(-1), /Release Witness run:.*123456/);
});
test('repeated delivery skips exact bot comment on a later page', () => {
  const { api, writes } = fake();
  assert.equal(appendReceipt(repo, push, api), 'recorded');
  assert.equal(appendReceipt(repo, push, api), 'already-recorded');
  assert.equal(writes.length, 1);
});
test('historical bot issue in any state remains the evidence and is not re-created', () => {
  const { api, writes } = fake({ issues: [{ user: bot, title: push.title, state: 'closed' }] });
  assert.equal(appendReceipt(repo, push, api), 'legacy-recorded');
  assert.equal(writes.length, 0);
});
test('unrelated human or PR titles are not mistaken for existing bot intake', () => {
  const { api, writes } = fake({ issues: [{ user: { login: 'human' }, title: push.title }, { user: bot, title: push.title, pull_request: {} }] });
  assert.equal(appendReceipt(repo, push, api), 'recorded');
  assert.equal(writes.length, 1);
});
test('closed, locked, wrong or missing ledger refuses without a write', () => {
  for (const ledger of [{ state: 'closed' }, { locked: true }, { id: 99 }, { pull_request: {} }]) {
    const { api, writes } = fake({ ledger });
    assert.throws(() => appendReceipt(repo, push, api));
    assert.equal(writes.length, 0);
  }
});
test('read failure or invalid receipt/repository refuses without a write', () => {
  const { api, writes } = fake({ failRead: true });
  assert.throws(() => appendReceipt(repo, push, api));
  assert.throws(() => appendReceipt('other/repo', push, api));
  assert.throws(() => appendReceipt(repo, { title: 'other', body: 'x' }, api));
  assert.equal(writes.length, 0);
});
test('only merged main PRs outside promotion branches qualify', () => {
  for (const p of [{...pr, merged: false}, {...pr, base: {...pr.base, ref: 'dev'}}, {...pr, head: {ref: 'federation/promotion/x'}}])
    assert.equal(promotionReceipt(repo, p, '123456'), null);
  assert.throws(() => promotionReceipt(repo, {...pr, merge_commit_sha: 'bad'}, '123456'));
});
