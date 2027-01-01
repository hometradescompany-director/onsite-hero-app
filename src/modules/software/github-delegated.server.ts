import { z } from 'zod';
import { GITHUB_EXPECTED_LOGIN, GITHUB_CALLBACK_PATH, GitHubAppSetupSchema, githubAppSetupPlan, githubAuthorizationOrigin, type GitHubAppSetup } from './github-delegated';
import { ATLAS_GITHUB_REPOSITORY, type GitHubProbeInput } from './github-direct';
import { probeGitHubDirect } from './github-direct.server';

export const APP_CONFIG_SECRET = 'atlas-github-app-config';
export const APP_CREDENTIAL_SECRET = 'atlas-github-app-credential';
const ConfigSchema = z.object({ clientId: z.string().regex(/^[A-Za-z0-9_.-]{1,100}$/), clientSecret: z.string().min(20).max(200), encryptionKey: z.string().regex(/^[a-f0-9]{64}$/) }).strict();
export type AppConfig = z.infer<typeof ConfigSchema>;
const TokenSchema = z.object({ access_token: z.string().regex(/^[A-Za-z0-9_]+$/).max(500), token_type: z.literal('bearer'), expires_in: z.number().int().positive().max(86400), refresh_token: z.string().regex(/^[A-Za-z0-9_]+$/).max(500), refresh_token_expires_in: z.number().int().positive().max(31536000) });
const CredentialSchema = z.object({ ownerId: z.string().uuid(), githubId: z.number().int().positive(), login: z.literal(GITHUB_EXPECTED_LOGIN), accessToken: z.string().min(1).max(500), refreshToken: z.string().min(1).max(500), expiresAt: z.number().finite(), refreshExpiresAt: z.number().finite() }).strict();
export type DelegatedCredential = z.infer<typeof CredentialSchema>;
export interface DelegatedAttempt { id: string; ownerId: string; stateHash: string; browserHash: string; origin: string; sealedVerifier: string; sealedCode: string | null; expiresAt: string; phase: 'pending' | 'callback' | 'consumed' }
export interface DelegatedDeps {
  authorize: () => Promise<void>; ownerId: string; fetch: typeof fetch;
  read: (name: string) => Promise<Uint8Array | null>;
  write: (name: string, bytes: Uint8Array) => Promise<void>;
  audit: (action: string) => Promise<boolean>;
  insert: (attempt: DelegatedAttempt) => Promise<void>;
  find: (stateHash: string) => Promise<DelegatedAttempt | null>;
  stage: (id: string, sealedCode: string) => Promise<boolean>;
  consume: (id: string, ownerId: string, browserHash: string) => Promise<DelegatedAttempt | null>;
  lease: (holder: string) => Promise<boolean>;
  release: (holder: string) => Promise<void>;
}
const encoder = new TextEncoder();
const decoder = new TextDecoder();
export function randomHex() { return Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2, '0')).join(''); }
export async function hash(value: string) { return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(value))), b => b.toString(16).padStart(2, '0')).join(''); }
function base64url(bytes: Uint8Array) { return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, ''); }
async function key(config: AppConfig) { return crypto.subtle.importKey('raw', Uint8Array.from(config.encryptionKey.match(/../g)!, b => parseInt(b, 16)), 'AES-GCM', false, ['encrypt', 'decrypt']); }
export async function seal(value: string, config: AppConfig, context: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: encoder.encode(context) }, await key(config), encoder.encode(value)));
  return `${base64url(iv)}.${base64url(encrypted)}`;
}
export async function unseal(value: string, config: AppConfig, context: string) {
  const [iv, cipher] = value.split('.');
  if (!iv || !cipher || value.length > 3000) throw new Error('Authorization material invalid.');
  const decode = (s: string) => Uint8Array.from(atob(s.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0));
  return decoder.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: decode(iv), additionalData: encoder.encode(context) }, await key(config), decode(cipher)));
}
async function readConfig(deps: Pick<DelegatedDeps, 'read'>) {
  const bytes = await deps.read(APP_CONFIG_SECRET);
  if (!bytes) throw new Error('Register and configure the Atlas GitHub App first.');
  return ConfigSchema.parse(JSON.parse(decoder.decode(bytes)));
}
async function readCredential(deps: Pick<DelegatedDeps, 'read'>) {
  const bytes = await deps.read(APP_CREDENTIAL_SECRET);
  return bytes ? CredentialSchema.parse(JSON.parse(decoder.decode(bytes))) : null;
}
async function boundedJson(response: Response): Promise<unknown> {
  if (!response.ok || !response.body) throw new Error('GitHub refused the request. Reauthorize or check app permissions.');
  const reader = response.body.getReader(); let length = 0; let text = '';
  try { while (true) { const chunk = await reader.read(); if (chunk.done) break; length += chunk.value.byteLength; if (length > 64000) { await reader.cancel(); throw new Error('GitHub response invalid.'); } text += decoder.decode(chunk.value, { stream: true }); } }
  finally { reader.releaseLock(); }
  text += decoder.decode(); return JSON.parse(text);
}
async function exchange(config: AppConfig, fields: Record<string, string>, deps: Pick<DelegatedDeps, 'fetch'>) {
  const response = await deps.fetch('https://github.com/login/oauth/access_token', {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(15000),
    headers: { Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: config.clientId, client_secret: config.clientSecret, ...fields }).toString(),
  });
  return TokenSchema.parse(await boundedJson(response));
}
async function verifyIdentity(token: string, deps: Pick<DelegatedDeps, 'fetch'>) {
  const headers = { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}`, 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'Atlas-GitHub-Authorization' };
  const get = (path: string) => deps.fetch(`https://api.github.com${path}`, { method: 'GET', headers, redirect: 'error', signal: AbortSignal.timeout(15000) }).then(boundedJson);
  const identity = z.object({ login: z.literal(GITHUB_EXPECTED_LOGIN), id: z.number().int().positive(), type: z.literal('User') }).parse(await get('/user'));
  const repo = z.object({ full_name: z.literal(ATLAS_GITHUB_REPOSITORY), id: z.number().int().positive(), permissions: z.object({ pull: z.literal(true) }) }).parse(await get(`/repos/${ATLAS_GITHUB_REPOSITORY}`));
  return { identity, repo };
}
async function persist(token: z.infer<typeof TokenSchema>, identity: { id: number }, deps: DelegatedDeps, now: number) {
  const credential: DelegatedCredential = { ownerId: deps.ownerId, githubId: identity.id, login: GITHUB_EXPECTED_LOGIN, accessToken: token.access_token, refreshToken: token.refresh_token, expiresAt: now + token.expires_in * 1000, refreshExpiresAt: now + token.refresh_token_expires_in * 1000 };
  await deps.write(APP_CREDENTIAL_SECRET, encoder.encode(JSON.stringify(credential)));
  let auditRecorded = false; try { auditRecorded = await deps.audit('credential'); } catch { /* Never repeat a committed token rotation for audit acknowledgement. */ }
  return { path: 'C', state: 'connected', login: credential.login, repository: ATLAS_GITHUB_REPOSITORY, expiresAt: new Date(credential.expiresAt).toISOString(), executionEnabled: false, auditRecorded } as const;
}
export async function saveAppSetup(input: GitHubAppSetup, deps: DelegatedDeps) {
  await deps.authorize(); const parsed = GitHubAppSetupSchema.parse(input);
  if (parsed.dryRun) return { ...githubAppSetupPlan(), saved: false, dryRun: true, outcome: 'preview' as const, auditRecorded: false };
  if (!parsed.confirmed) throw new Error('Preview and confirm this exact app configuration first.');
  const holder = crypto.randomUUID(); if (!await deps.lease(holder)) throw new Error('Another credential operation is in progress.');
  try {
    const existing = await deps.read(APP_CONFIG_SECRET);
    if (existing) throw new Error('App configuration already exists. Rotation needs a separately verified reconnect procedure.');
    const config: AppConfig = { clientId: parsed.clientId, clientSecret: parsed.clientSecret, encryptionKey: randomHex() };
    const expected = encoder.encode(JSON.stringify(config));
    // One attempted write only. An acknowledgement can be lost after the provider
    // commits; read the exact fixed-name value instead of retrying the operation.
    try { await deps.write(APP_CONFIG_SECRET, expected); } catch { /* Outcome is not yet known. */ }
    let verified = false;
    try {
      const actual = await deps.read(APP_CONFIG_SECRET);
      verified = !!actual && actual.length === expected.length &&
        actual.every((byte, index) => byte === expected[index]);
    } catch { /* A read failure is not evidence of absence or success. */ }
    if (!verified) return { ...githubAppSetupPlan(), saved: false, dryRun: false, outcome: 'write_unverified' as const, auditRecorded: false };
    let auditRecorded = false; try { auditRecorded = await deps.audit('config'); } catch { /* Verified save; never repeat for audit. */ }
    return { ...githubAppSetupPlan(), saved: true, dryRun: false, outcome: 'saved' as const, auditRecorded };
  } finally { try { await deps.release(holder); } catch { /* Lease expires; never repeat a committed exchange. */ } }
}
export async function beginAuthorization(origin: string, deps: DelegatedDeps, now = Date.now(), local = false) {
  await deps.authorize(); origin = githubAuthorizationOrigin(origin, local);
  const config = await readConfig(deps);
  const existing = await readCredential(deps);
  if (existing && existing.ownerId !== deps.ownerId) throw new Error('This GitHub connection belongs to another Atlas owner.');
  const id = crypto.randomUUID(), state = randomHex(), browser = randomHex(), verifier = randomHex();
  const challenge = base64url(new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(verifier))));
  await deps.insert({ id, ownerId: deps.ownerId, stateHash: await hash(state), browserHash: await hash(browser), origin,
    sealedVerifier: await seal(verifier, config, `${id}:verifier`), sealedCode: null, phase: 'pending', expiresAt: new Date(now + 600000).toISOString() });
  const url = new URL('https://github.com/login/oauth/authorize');
  url.search = new URLSearchParams({ client_id: config.clientId, redirect_uri: origin + GITHUB_CALLBACK_PATH, state, code_challenge: challenge, code_challenge_method: 'S256', scope: 'offline_access', login: GITHUB_EXPECTED_LOGIN, allow_signup: 'false' }).toString();
  return { url: url.toString(), browser, id };
}
/** Public callback only stages encrypted exchange material; it cannot bind identity or store a token. */
export async function stageCallback(input: { state: string; code: string; browser: string; origin: string }, deps: DelegatedDeps, now = Date.now()) {
  if (!/^[a-f0-9]{64}$/.test(input.state) || !/^[a-f0-9]{64}$/.test(input.browser) || !/^[A-Za-z0-9_-]{1,500}$/.test(input.code)) throw new Error('GitHub callback refused.');
  const attempt = await deps.find(await hash(input.state));
  if (!attempt || attempt.phase !== 'pending' || Date.parse(attempt.expiresAt) <= now || attempt.browserHash !== await hash(input.browser) || attempt.origin !== input.origin) throw new Error('GitHub callback refused.');
  const config = await readConfig(deps);
  if (!await deps.stage(attempt.id, await seal(input.code, config, `${attempt.id}:code`))) throw new Error('GitHub callback already used.');
  return { id: attempt.id, origin: attempt.origin };
}
export async function completeAuthorization(id: string, browser: string, deps: DelegatedDeps, now = Date.now()) {
  await deps.authorize();
  if (!z.string().uuid().safeParse(id).success || !/^[a-f0-9]{64}$/.test(browser)) throw new Error('No valid GitHub authorization to complete.');
  const holder = crypto.randomUUID(); if (!await deps.lease(holder)) throw new Error('Another credential operation is in progress.');
  try {
    const existing = await readCredential(deps);
    if (existing && existing.ownerId !== deps.ownerId) throw new Error('This GitHub connection belongs to another Atlas owner.');
    const attempt = await deps.consume(id, deps.ownerId, await hash(browser));
    if (!attempt || attempt.phase !== 'callback' || Date.parse(attempt.expiresAt) <= now || attempt.browserHash !== await hash(browser) || !attempt.sealedCode) throw new Error('GitHub authorization expired, used or owned by another account.');
    const config = await readConfig(deps);
    const token = await exchange(config, { code: await unseal(attempt.sealedCode, config, `${id}:code`), code_verifier: await unseal(attempt.sealedVerifier, config, `${id}:verifier`), redirect_uri: attempt.origin + GITHUB_CALLBACK_PATH }, deps);
    const { identity } = await verifyIdentity(token.access_token, deps);
    if (existing && existing.githubId !== identity.id) throw new Error('GitHub identity changed. Owner review required.');
    return await persist(token, identity, deps, now);
  } finally { try { await deps.release(holder); } catch { /* Lease expires; never repeat a committed exchange. */ } }
}
export async function delegatedStatus(deps: DelegatedDeps, now = Date.now()) {
  await deps.authorize();
  const bytes = await deps.read(APP_CONFIG_SECRET);
  if (!bytes) return { path: 'C', configured: false, configState: 'absent', state: 'not_connected', executionEnabled: false } as const;
  try { ConfigSchema.parse(JSON.parse(decoder.decode(bytes))); }
  catch { return { path: 'C', configured: false, configState: 'invalid', state: 'not_connected', executionEnabled: false } as const; }
  const c = await readCredential(deps);
  if (c && c.ownerId !== deps.ownerId) return { path: 'C', configured: true, configState: 'verified', state: 'other_owner', executionEnabled: false } as const;
  return { path: 'C', configured: true, configState: 'verified', state: !c ? 'not_connected' : c.refreshExpiresAt <= now ? 'reauthorize' : c.expiresAt <= now + 60000 ? 'renewal_required' : 'connected', executionEnabled: false, expiresAt: c ? new Date(c.expiresAt).toISOString() : null } as const;
}
export async function delegatedToken(deps: DelegatedDeps, now = Date.now()) {
  await deps.authorize();
  let c = await readCredential(deps);
  if (!c || c.ownerId !== deps.ownerId) throw new Error('Connect GitHub as the bound Atlas owner first.');
  if (c.expiresAt > now + 60000) return c.accessToken;
  if (c.refreshExpiresAt <= now) throw new Error('GitHub renewal expired. Connect GitHub again.');
  const holder = crypto.randomUUID(); if (!await deps.lease(holder)) throw new Error('Credential renewal in progress; no retry or fallback was attempted.');
  try {
    c = await readCredential(deps);
    if (!c || c.ownerId !== deps.ownerId || c.refreshExpiresAt <= now) throw new Error('GitHub reauthorization required.');
    if (c.expiresAt > now + 60000) return c.accessToken;
    const token = await exchange(await readConfig(deps), { grant_type: 'refresh_token', refresh_token: c.refreshToken }, deps);
    const { identity } = await verifyIdentity(token.access_token, deps);
    if (identity.id !== c.githubId) throw new Error('GitHub identity changed. Reauthorization required.');
    await persist(token, identity, deps, now); return token.access_token;
  } finally { try { await deps.release(holder); } catch { /* Lease expires; never repeat a committed exchange. */ } }
}
export async function probeDelegated(input: GitHubProbeInput, deps: DelegatedDeps) {
  return probeGitHubDirect(input, { authorize: deps.authorize, fetch: deps.fetch, read: async () => encoder.encode(await delegatedToken(deps)) });
}
