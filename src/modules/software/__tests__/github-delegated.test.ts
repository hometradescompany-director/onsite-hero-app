import { describe, it, expect, vi } from 'vitest';
import { beginAuthorization, stageCallback, completeAuthorization, delegatedStatus, delegatedToken, saveAppSetup, hash, seal, unseal, APP_CONFIG_SECRET, APP_CREDENTIAL_SECRET, type DelegatedDeps, type DelegatedAttempt, type AppConfig } from '../github-delegated.server';
import { githubAuthorizationOrigin, GitHubAppSetupSchema } from '../github-delegated';
import { probeGitHubConnector } from '../github-connector.server';
import { readFileSync } from 'node:fs';
import { setupPreviewProof, verifySetupPreview } from '../github-setup-proof.server';
const owner = '11111111-1111-4111-8111-111111111111', otherOwner = '22222222-2222-4222-8222-222222222222';
const origin = 'https://endless-technologies.tech';
const config: AppConfig = { clientId: 'Iv1.synthetic', clientSecret: 'SYNTHETIC_APP_SECRET_ONLY', encryptionKey: 'a'.repeat(64) };
const access = 'ghu_SYNTHETIC_ACCESS_ONLY', refresh = 'ghr_SYNTHETIC_REFRESH_ONLY';
const token = { access_token: access, refresh_token: refresh, token_type: 'bearer', expires_in: 28800, refresh_token_expires_in: 15552000 };
const enc = (value: unknown) => new TextEncoder().encode(JSON.stringify(value));
function fixture() {
  const secrets = new Map<string, Uint8Array>([[APP_CONFIG_SECRET, enc(config)]]);
  const attempts = new Map<string, DelegatedAttempt>(); let locked = false;
  const d: DelegatedDeps = {
    ownerId: owner, authorize: vi.fn(async () => {}),
    read: vi.fn(async n => secrets.get(n) ?? null), write: vi.fn(async (n, bytes) => { secrets.set(n, bytes); }), audit: vi.fn(async () => true),
    insert: vi.fn(async a => { attempts.set(a.id, a); }), find: vi.fn(async h => [...attempts.values()].find(a => a.stateHash === h) ?? null),
    stage: vi.fn(async (id, code) => { const a = attempts.get(id); if (!a || a.phase !== 'pending') return false; a.sealedCode = code; a.phase = 'callback'; return true; }),
    consume: vi.fn(async (id, userId, browserHash) => { const a = attempts.get(id); if (!a || a.ownerId !== userId || a.browserHash !== browserHash || a.phase !== 'callback') return null; attempts.delete(id); return a; }),
    lease: vi.fn(async () => { if (locked) return false; locked = true; return true; }), release: vi.fn(async () => { locked = false; }),
    fetch: vi.fn<typeof fetch>(async url => String(url).includes('/login/oauth/') ? Response.json(token) : String(url).endsWith('/user') ? Response.json({ login: 'hometradescompany-director', id: 273668945, type: 'User' }) : Response.json({ full_name: 'hometradescompany-director/atlas', id: 1350249152, permissions: { pull: true } })),
  };
  return { d, secrets, attempts };
}
async function staged(d: DelegatedDeps) {
  const begin = await beginAuthorization(origin, d); const url = new URL(begin.url);
  const state = url.searchParams.get('state')!;
  await stageCallback({ state, code: 'SYNTHETIC_CODE', browser: begin.browser, origin }, d);
  return { ...begin, state };
}
function credential(expired = false) { return { ownerId: owner, githubId: 273668945, login: 'hometradescompany-director', accessToken: access, refreshToken: refresh, expiresAt: Date.now() + (expired ? -1000 : 1000000), refreshExpiresAt: Date.now() + 2000000 }; }

describe('GitHub App configuration and encryption', () => {
  it('rejects unsafe setup and unregistered domains', () => {
    expect(GitHubAppSetupSchema.safeParse({ clientId: 'bad&url=x', clientSecret: config.clientSecret, dryRun: true, confirmed: false }).success).toBe(false);
    expect(() => githubAuthorizationOrigin('https://attacker.test')).toThrow();
    expect(() => githubAuthorizationOrigin('http://localhost:8080')).toThrow();
    expect(githubAuthorizationOrigin('http://localhost:8080', true)).toBe('http://localhost:8080');
  });
  it('previews with no writes, secret values or fingerprints', async () => {
    const { d } = fixture(); expect(GitHubAppSetupSchema.safeParse({ ...config, dryRun: true, confirmed: false }).success).toBe(false);
    const result = await saveAppSetup({ clientId: config.clientId, clientSecret: config.clientSecret, dryRun: true, confirmed: false }, d);
    expect(result.saved).toBe(false); expect(d.write).not.toHaveBeenCalled(); expect(d.lease).not.toHaveBeenCalled(); expect(JSON.stringify(result)).not.toContain(config.clientSecret);
  });
  it('denies unconfirmed setup and protects existing configuration', async () => {
    const { d } = fixture(); await expect(saveAppSetup({ clientId: config.clientId, clientSecret: config.clientSecret, dryRun: false, confirmed: false }, d)).rejects.toThrow('confirm');
    await expect(saveAppSetup({ clientId: config.clientId, clientSecret: config.clientSecret, dryRun: false, confirmed: true }, d)).rejects.toThrow('already exists'); expect(d.write).not.toHaveBeenCalled();
  });
  it('stores new config only at the fixed Secret Manager name', async () => {
    const { d, secrets } = fixture(); secrets.clear(); const r = await saveAppSetup({ clientId: config.clientId, clientSecret: config.clientSecret, dryRun: false, confirmed: true }, d);
    expect(r.saved).toBe(true); expect(secrets.has(APP_CONFIG_SECRET)).toBe(true); expect(secrets.has(APP_CREDENTIAL_SECRET)).toBe(false); expect(JSON.stringify(r)).not.toContain(config.clientSecret);
  });
  const saveInput = { clientId: config.clientId, clientSecret: config.clientSecret, dryRun: false, confirmed: true };
  it('does not report a saved app if the acknowledged write cannot be read back', async () => {
    const { d, secrets } = fixture(); secrets.clear();
    d.write = vi.fn(async () => {});
    const r = await saveAppSetup(saveInput, d);
    expect(r).toMatchObject({ saved: false, dryRun: false, outcome: 'write_unverified', auditRecorded: false });
    expect(d.write).toHaveBeenCalledTimes(1); expect(d.audit).not.toHaveBeenCalled(); expect(d.release).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(r)).not.toContain(config.clientSecret);
  });
  it('recovers a committed config after a lost write acknowledgement with readback only', async () => {
    const { d, secrets } = fixture(); secrets.clear();
    d.write = vi.fn(async (n, bytes) => { secrets.set(n, bytes); throw new Error('lost acknowledgement'); });
    const r = await saveAppSetup(saveInput, d);
    expect(r).toMatchObject({ saved: true, outcome: 'saved', auditRecorded: true });
    expect(d.write).toHaveBeenCalledTimes(1); expect(d.audit).toHaveBeenCalledTimes(1);
  });
  it('does not audit or overwrite mismatching configuration readback', async () => {
    const { d, secrets } = fixture(); secrets.clear();
    d.write = vi.fn(async (n) => { secrets.set(n, enc({ ...config, clientId: 'different-client' })); });
    const r = await saveAppSetup(saveInput, d);
    expect(r).toMatchObject({ saved: false, outcome: 'write_unverified', auditRecorded: false });
    expect(d.write).toHaveBeenCalledTimes(1); expect(d.audit).not.toHaveBeenCalled();
    expect(JSON.stringify(r)).not.toContain('different-client');
  });
  it('does not claim a committed save after readback transport error', async () => {
    const { d, secrets } = fixture(); secrets.clear();
    d.read = vi.fn(async () => null).mockRejectedValueOnce(new Error('initial read refused'));
    await expect(saveAppSetup(saveInput, d)).rejects.toThrow();
    expect(d.write).not.toHaveBeenCalled();
    d.read = vi.fn(async () => { throw new Error('readback unavailable'); }).mockResolvedValueOnce(null);
    const r = await saveAppSetup(saveInput, d);
    expect(r).toMatchObject({ saved: false, outcome: 'write_unverified', auditRecorded: false });
    expect(d.write).toHaveBeenCalledTimes(1); expect(d.audit).not.toHaveBeenCalled();
  });
  it('rejects an invalid config even when an apparent credential exists', async () => {
    const { d, secrets } = fixture(); secrets.set(APP_CONFIG_SECRET, enc({ malformed: true }));
    secrets.set(APP_CREDENTIAL_SECRET, enc(credential()));
    expect(await delegatedStatus(d)).toMatchObject({ configured: false, configState: 'invalid', state: 'not_connected' });
    expect(d.fetch).not.toHaveBeenCalled();
  });
  it('preserves a verified config if the Witness acknowledgement is lost', async () => {
    const { d, secrets } = fixture(); secrets.clear(); d.audit = vi.fn(async () => { throw new Error('audit'); });
    const r = await saveAppSetup(saveInput, d);
    expect(r).toMatchObject({ saved: true, outcome: 'saved', auditRecorded: false });
    expect(d.write).toHaveBeenCalledTimes(1);
    await expect(saveAppSetup(saveInput, d)).rejects.toThrow('already exists');
    expect(d.write).toHaveBeenCalledTimes(1);
  });
  it('encrypts exchange material with context binding', async () => {
    const encrypted = await seal('SYNTHETIC_CODE', config, 'attempt:code'); expect(encrypted).not.toContain('SYNTHETIC_CODE');
    expect(await unseal(encrypted, config, 'attempt:code')).toBe('SYNTHETIC_CODE'); await expect(unseal(encrypted, config, 'other:code')).rejects.toThrow();
  });
});

describe('owner-bound browser authorization', () => {
  it.each(['begin','complete','status','token'] as const)('denies anonymous %s before secrets and fetch', async operation => {
    const { d } = fixture(); d.authorize = vi.fn(async () => { throw new Error('Unauthorized'); });
    const call = operation === 'begin' ? () => beginAuthorization(origin, d) : operation === 'complete' ? () => completeAuthorization(owner, 'a'.repeat(64), d) : operation === 'status' ? () => delegatedStatus(d) : () => delegatedToken(d);
    await expect(call()).rejects.toThrow('Unauthorized'); expect(d.read).not.toHaveBeenCalled(); expect(d.fetch).not.toHaveBeenCalled();
  });
  it('sends random state and S256 challenge, never verifier or app secret', async () => {
    const { d, attempts } = fixture(); const b = await beginAuthorization(origin, d); const u = new URL(b.url); const a = attempts.get(b.id)!;
    expect(u.origin).toBe('https://github.com'); expect(u.searchParams.get('code_challenge_method')).toBe('S256'); expect(u.searchParams.get('scope')).toBe('offline_access'); expect(u.searchParams.get('redirect_uri')).toBe(origin + '/api/public/github/authorize-callback');
    expect(u.searchParams.get('code_challenge')).toHaveLength(43); expect(b.url).not.toContain(config.clientSecret);
    expect(a.ownerId).toBe(owner); expect(a.stateHash).toBe(await hash(u.searchParams.get('state')!)); expect(a.sealedVerifier).not.toBe(u.searchParams.get('code_challenge')); expect(d.fetch).not.toHaveBeenCalled();
  });
  it('cannot initiate with another owner binding', async () => {
    const { d, secrets } = fixture(); secrets.set(APP_CREDENTIAL_SECRET, enc({ ...credential(), ownerId: otherOwner })); await expect(beginAuthorization(origin, d)).rejects.toThrow('another Atlas owner'); expect(d.insert).not.toHaveBeenCalled();
  });
  it.each(['browser','origin','state','expired'] as const)('refuses mismatched %s before exchange', async field => {
    const { d, attempts } = fixture(); const b = await beginAuthorization(origin, d); const s = new URL(b.url).searchParams.get('state')!;
    const input = { state: s, code: 'SYNTHETIC_CODE', browser: b.browser, origin };
    if (field === 'browser') input.browser = 'f'.repeat(64); if (field === 'origin') input.origin = 'https://hometradesco.com.au'; if (field === 'state') input.state = 'f'.repeat(64); if (field === 'expired') attempts.get(b.id)!.expiresAt = new Date(0).toISOString();
    await expect(stageCallback(input, d)).rejects.toThrow('refused'); expect(d.fetch).not.toHaveBeenCalled(); expect(d.write).not.toHaveBeenCalled();
  });
  it('allows only one callback claim', async () => {
    const { d } = fixture(); const b = await beginAuthorization(origin, d); const input = { state: new URL(b.url).searchParams.get('state')!, code: 'SYNTHETIC_CODE', browser: b.browser, origin };
    const outcomes = await Promise.allSettled([stageCallback(input, d), stageCallback(input, d)]); expect(outcomes.filter(x => x.status === 'fulfilled')).toHaveLength(1); expect(d.fetch).not.toHaveBeenCalled();
  });
  it('completion checks owner and browser before spending the code', async () => {
    const { d, attempts } = fixture(); const b = await staged(d);
    await expect(completeAuthorization(b.id, 'f'.repeat(64), d)).rejects.toThrow(); expect(attempts.has(b.id)).toBe(true); expect(d.fetch).not.toHaveBeenCalled();
    d.ownerId = otherOwner; await expect(completeAuthorization(b.id, b.browser, d)).rejects.toThrow(); expect(d.fetch).not.toHaveBeenCalled();
  });
  it('binds verified identity and repository without returning credentials', async () => {
    const { d, secrets } = fixture(); const b = await staged(d); const r = await completeAuthorization(b.id, b.browser, d);
    expect(r).toMatchObject({ state: 'connected', login: 'hometradescompany-director', executionEnabled: false });
    const stored = JSON.parse(new TextDecoder().decode(secrets.get(APP_CREDENTIAL_SECRET))); expect(stored.ownerId).toBe(owner); expect(stored.githubId).toBe(273668945);
    for (const secret of [access, refresh, config.clientSecret, 'SYNTHETIC_CODE']) expect(JSON.stringify(r)).not.toContain(secret);
    await expect(completeAuthorization(b.id, b.browser, d)).rejects.toThrow(); expect(d.fetch).toHaveBeenCalledTimes(3);
  });
  it.each(['identity','repository','permission','nonexpiring'] as const)('rejects invalid %s without saving credentials', async field => {
    const { d } = fixture(); const b = await staged(d);
    d.fetch = vi.fn<typeof fetch>(async url => String(url).includes('/login/oauth/') ? Response.json(field === 'nonexpiring' ? { access_token: access, token_type: 'bearer' } : token) : String(url).endsWith('/user') ? Response.json({ login: field === 'identity' ? 'wrong-account' : 'hometradescompany-director', id: 273668945, type: 'User' }) : Response.json({ full_name: field === 'repository' ? 'other/repo' : 'hometradescompany-director/atlas', id: 1350249152, permissions: { pull: field !== 'permission' } }));
    await expect(completeAuthorization(b.id, b.browser, d)).rejects.toThrow(); expect(d.write).not.toHaveBeenCalled();
  });
  it('does not repeat a stored credential when audit fails', async () => {
    const { d } = fixture(); const b = await staged(d); d.audit = vi.fn(async () => { throw new Error('audit'); }); const r = await completeAuthorization(b.id, b.browser, d); expect(r.auditRecorded).toBe(false); expect(d.write).toHaveBeenCalledTimes(1);
  });
});

describe('credential lifecycle', () => {
  it('does not renew fresh credentials or expose them in status', async () => {
    const { d, secrets } = fixture(); secrets.set(APP_CREDENTIAL_SECRET, enc(credential())); expect(await delegatedToken(d)).toBe(access); expect(d.fetch).not.toHaveBeenCalled(); expect(JSON.stringify(await delegatedStatus(d))).not.toContain(access);
  });
  it('renews expired access under an atomic lease and verifies identity again', async () => {
    const { d, secrets } = fixture(); secrets.set(APP_CREDENTIAL_SECRET, enc(credential(true))); expect(await delegatedToken(d)).toBe(access); expect(d.lease).toHaveBeenCalledTimes(1); expect(d.write).toHaveBeenCalledTimes(1);
    const call = vi.mocked(d.fetch).mock.calls[0]; expect(String(call?.[1]?.body)).toContain('grant_type=refresh_token'); expect(d.fetch).toHaveBeenCalledTimes(3);
  });
  it('rejects expired renewal without provider calls', async () => {
    const { d, secrets } = fixture(); secrets.set(APP_CREDENTIAL_SECRET, enc({ ...credential(true), refreshExpiresAt: 0 })); await expect(delegatedToken(d)).rejects.toThrow('renewal expired'); expect(d.fetch).not.toHaveBeenCalled();
  });
  it('rejects concurrent renewal without rotating or falling back', async () => {
    const { d, secrets } = fixture(); secrets.set(APP_CREDENTIAL_SECRET, enc(credential(true))); d.lease = vi.fn(async () => false); await expect(delegatedToken(d)).rejects.toThrow('in progress'); expect(d.fetch).not.toHaveBeenCalled();
  });
  it('preserves numeric GitHub identity on renewal', async () => {
    const { d, secrets } = fixture(); secrets.set(APP_CREDENTIAL_SECRET, enc({ ...credential(true), githubId: 123 })); await expect(delegatedToken(d)).rejects.toThrow('identity changed'); expect(d.write).not.toHaveBeenCalled();
  });
  it('fails closed without retry if rotated token cannot be stored', async () => {
    const { d, secrets } = fixture(); secrets.set(APP_CREDENTIAL_SECRET, enc(credential(true))); d.write = vi.fn(async () => { throw new Error('storage'); }); await expect(delegatedToken(d)).rejects.toThrow(); expect(d.write).toHaveBeenCalledTimes(1); expect(d.fetch).toHaveBeenCalledTimes(3);
  });
});

describe('separate connector path', () => {
  it('uses only gateway credentials and drops provider error bodies', async () => {
    const fetcher = vi.fn<typeof fetch>(async () => new Response(access, { status: 403 }));
    const r = await probeGitHubConnector({ operation: 'repository', ref: 'main' }, { authorize: async () => {}, connectionKey: 'SYNTHETIC_CONNECTOR_KEY', platformKey: 'SYNTHETIC_PLATFORM_KEY', fetch: fetcher });
    expect(fetcher.mock.calls[0]?.[0]).toBe('https://connector-gateway.lovable.dev/github/repos/hometradescompany-director/atlas');
    expect(new Headers(fetcher.mock.calls[0]?.[1]?.headers).get('X-Connection-Api-Key')).toBe('SYNTHETIC_CONNECTOR_KEY'); expect(JSON.stringify(r)).not.toContain(access); expect(r.executionEnabled).toBe(false);
  });
  it('missing connector does not attempt direct fallback', async () => {
    const fetcher = vi.fn(); const r = await probeGitHubConnector({ operation: 'repository', ref: 'main' }, { authorize: async () => {}, connectionKey: undefined, platformKey: 'present', fetch: fetcher }); expect(r.state).toBe('not_configured'); expect(fetcher).not.toHaveBeenCalled();
  });
  it('anonymous connector probe denies before fetch', async () => {
    const fetcher = vi.fn(); await expect(probeGitHubConnector({ operation: 'repository', ref: 'main' }, { authorize: async () => { throw new Error('Unauthorized'); }, connectionKey: 'present', platformKey: 'present', fetch: fetcher })).rejects.toThrow('Unauthorized'); expect(fetcher).not.toHaveBeenCalled();
  });
});

describe('server-only persistence and callback boundary', () => {
  it('migration gives no browser grants and enables RLS on both tables', () => {
    const sql = readFileSync('drizzle/migrations/0009_github_delegated_authorization.sql', 'utf8');
    expect(sql.match(/ENABLE ROW LEVEL SECURITY/g)).toHaveLength(2); expect(sql).toContain('REVOKE ALL'); expect(sql).toContain('TO service_role'); expect(sql).not.toMatch(/GRANT .* TO authenticated/);
  });
  it('callback returns no credential material and refuses malformed inputs', () => {
    const callback = readFileSync('src/routes/api/public/github/authorize-callback.ts', 'utf8'); expect(callback).toContain('stageCallback'); expect(callback).not.toContain('access_token'); expect(callback).toContain("'Referrer-Policy': 'no-referrer'");
  });
});


describe('server-verified setup dry-run', () => {
  it('accepts only the original owner and exact configuration within expiry', async () => {
    const input = { clientId: config.clientId, clientSecret: config.clientSecret, dryRun: true, confirmed: false };
    const root = new Uint8Array(32).fill(42);
    const proof = await setupPreviewProof(input, owner, root, 1000);
    expect(proof).not.toContain(config.clientSecret);
    expect(await verifySetupPreview(proof, { ...input, dryRun: false, confirmed: true }, owner, root, 1001)).toBe(true);
    expect(await verifySetupPreview(proof, input, otherOwner, root, 1001)).toBe(false);
    expect(await verifySetupPreview(proof, { ...input, clientSecret: 'DIFFERENT_SECRET' }, owner, root, 1001)).toBe(false);
    expect(await verifySetupPreview(proof, input, owner, root, 601001)).toBe(false);
    expect(await verifySetupPreview('forged', input, owner, root, 1001)).toBe(false);
  });
});
