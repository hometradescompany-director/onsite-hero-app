import { GITLAB_SMOKE_PROJECT_ID, GITLAB_SMOKE_REF, GitLabSmokeRequestSchema, parseGitLabPipeline, type GitLabSmokePreview, type GitLabSmokeReceipt, type GitLabSmokeRequest } from './gitlab-smoke';

export const GITLAB_TRIGGER_SECRET = 'atlas-gitlab-pipeline-trigger-token';
export interface GitLabSmokeConfig { projectId: number; token: string; root: string; }
export interface GitLabSmokeDeps {
  authorize(): Promise<void>;
  config(): Promise<GitLabSmokeConfig | null>;
  claim(requestId: string, projectId: number): Promise<'claimed' | 'duplicate' | 'cooldown'>;
  record(receipt: GitLabSmokeReceipt): Promise<boolean>;
  fetch: typeof fetch;
  actorId: string;
}
function validConfig(c: GitLabSmokeConfig | null): c is GitLabSmokeConfig {
  return !!c && c.projectId === GITLAB_SMOKE_PROJECT_ID && /^[A-Za-z0-9_-]{10,500}$/.test(c.token) && c.root.length >= 16;
}
async function sign(payload: string, root: string) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(root), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return Array.from(new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload))), b => b.toString(16).padStart(2, '0')).join('');
}
async function previewProof(c: GitLabSmokeConfig, actorId: string) {
  const payload = JSON.stringify({ actorId, projectId: c.projectId, ref: GITLAB_SMOKE_REF, expires: Date.now() + 300000 });
  return `${btoa(payload)}.${await sign(payload, c.root)}`;
}
async function verify(proof: string, c: GitLabSmokeConfig, actorId: string) {
  try {
    const [encoded, signature] = proof.split('.');
    if (!encoded || !signature) return false;
    const payload = atob(encoded);
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(c.root), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
    if (!/^[a-f0-9]{64}$/.test(signature)) return false;
    const bytes = Uint8Array.from(signature.match(/../g) ?? [], pair => parseInt(pair, 16));
    if (!await crypto.subtle.verify('HMAC', key, bytes, new TextEncoder().encode(payload))) return false;
    const p: unknown = JSON.parse(payload);
    if (!p || typeof p !== 'object') return false;
    const v = p as Record<string, unknown>;
    return v['actorId'] === actorId && v['projectId'] === c.projectId && v['ref'] === GITLAB_SMOKE_REF && typeof v['expires'] === 'number' && v['expires'] > Date.now() && v['expires'] <= Date.now() + 300000;
  } catch { return false; }
}
export async function previewGitLabSmoke(deps: GitLabSmokeDeps): Promise<GitLabSmokePreview> {
  await deps.authorize();
  let c: GitLabSmokeConfig | null;
  try { c = await deps.config(); } catch { c = null; }
  if (!validConfig(c)) return { ready: false, projectId: null, ref: GITLAB_SMOKE_REF, proof: null, detail: 'GitLab smoke configuration is missing or unavailable. No pipeline was triggered.' };
  return { ready: true, projectId: c.projectId, ref: GITLAB_SMOKE_REF, proof: await previewProof(c, deps.actorId), detail: 'Zero-write preview: one GitLab.com smoke pipeline, main ref, small Linux runner, two-minute duplicate guard. No GitHub clone.' };
}
async function boundedBody(response: Response): Promise<unknown> {
  if (!response.body) throw new Error('Invalid response');
  const reader = response.body.getReader(); let length = 0; let text = ''; const decoder = new TextDecoder();
  try {
    for (;;) { const chunk = await reader.read(); if (chunk.done) break; length += chunk.value.byteLength; if (length > 65536) { await reader.cancel(); throw new Error('Invalid response'); } text += decoder.decode(chunk.value, { stream: true }); }
  } finally { reader.releaseLock(); }
  return JSON.parse(text + decoder.decode());
}
export async function triggerGitLabSmoke(input: GitLabSmokeRequest, deps: GitLabSmokeDeps): Promise<GitLabSmokeReceipt | { state: 'duplicate' | 'cooldown'; detail: string }> {
  await deps.authorize();
  const request = GitLabSmokeRequestSchema.parse(input);
  let c: GitLabSmokeConfig | null;
  try { c = await deps.config(); } catch { c = null; }
  if (!validConfig(c)) throw new Error('GitLab smoke configuration unavailable. Nothing triggered.');
  if (!await verify(request.proof, c, deps.actorId)) throw new Error('Preview the fixed target again before confirming. Nothing triggered.');
  // A durable claim commits before the provider POST; lost acknowledgements never cause a retry.
  const claim = await deps.claim(request.requestId, c.projectId);
  if (claim !== 'claimed') return { state: claim, detail: claim === 'duplicate' ? 'This request was already submitted. No second pipeline was triggered; inspect the existing receipt or GitLab.' : 'Another smoke request was submitted within two minutes. No pipeline was triggered.' };
  let receipt: GitLabSmokeReceipt = { requestId: request.requestId, projectId: c.projectId, ref: GITLAB_SMOKE_REF, state: 'unknown', pipelineId: null, pipelineUrl: null, httpStatus: null, observedAt: new Date().toISOString(), auditRecorded: false };
  try {
    const response = await deps.fetch(`https://gitlab.com/api/v4/projects/${c.projectId}/trigger/pipeline`, {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(10000), headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ token: c.token, ref: GITLAB_SMOKE_REF }),
    });
    receipt.httpStatus = response.status;
    if (response.ok) { const pipeline = parseGitLabPipeline(await boundedBody(response), c.projectId); if (pipeline && !pipeline.pipelineUrl.includes(c.token)) receipt = { ...receipt, ...pipeline }; }
    else { await response.body?.cancel(); receipt.state = response.status >= 400 && response.status < 500 ? 'refused' : 'unknown'; }
  } catch { /* Never log provider bodies, credentials, or exceptions; never auto-retry a POST. */ }
  try { receipt.auditRecorded = await deps.record(receipt); } catch { /* Dispatch already occurred. Keep outcome separate from audit acknowledgement. */ }
  return receipt;
}
