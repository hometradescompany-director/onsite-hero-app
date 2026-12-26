import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pushReceipt } from './federation-push-intake.mjs';
const repo = 'hometradescompany-director/onsite-hero-app';
const before = '6feb5f1f6e5e7fac7896a80e4194eca22290a4c5';
const after = 'cf5b9884a96ffe993f10e5d812306d7341b844e5';
const event = { ref: 'refs/heads/main', before, after };
const merged = { merged_at: '2026-12-22T01:55:00Z', base: { ref: 'main', repo: { full_name: repo } }, merge_commit_sha: after };
test('records the real editor delta; repeated delivery uses the same key', () => {
  const first = pushReceipt(repo, event, []);
  assert.equal(first.title, `Federation intake: push ${after}`);
  assert.match(first.body, new RegExp(`${before}\\.\\.${after}`));
  assert.deepEqual(first, pushReceipt(repo, {...event, delivery: 'retry'}, []));
});
test('does not queue the same merge covered by existing PR intake', () => {
  assert.equal(pushReceipt(repo, event, [merged]), null);
});
test('historical associations and other targets do not hide a direct push', () => {
  for (const pr of [{...merged, merge_commit_sha: before}, {...merged, base:{...merged.base, ref:'dev'}}, {...merged, merged_at:null}])
    assert.ok(pushReceipt(repo, event, [pr]));
});
test('ignores non-main, deletion or unchanged ref', () => {
  for (const e of [{...event, ref:'refs/heads/dev'}, {...event, after:'0'.repeat(40)}, {...event, after:before}])
    assert.equal(pushReceipt(repo,e,[]),null);
});
test('non-fast-forward pushes are flagged for human review, never copied', () => {
  assert.match(pushReceipt(repo,{...event, forced:true},[]).body,/Non-fast-forward/);
});
test('rejects malformed IDs and repo names rather than interpolating them', () => {
  assert.throws(() => pushReceipt(repo,{...event, after:'--help'},[]));
  assert.throws(() => pushReceipt('x/y/z',event,[]));
});
