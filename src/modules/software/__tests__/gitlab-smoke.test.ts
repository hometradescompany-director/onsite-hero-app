import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { GitLabSmokeRequestSchema, parseGitLabPipeline } from '../gitlab-smoke';
import { previewGitLabSmoke, triggerGitLabSmoke, type GitLabSmokeDeps } from '../gitlab-smoke.server';
import { requireGitHubOwner } from '../github-direct.server';

const requestId = '11111111-1111-4111-8111-111111111111';
const actorId = '22222222-2222-4222-8222-222222222222';
const config = { projectId: 90164319, token: 'SYNTHETIC_TRIGGER_TOKEN_ONLY', root: 'synthetic-test-signing-root-not-real' };
const pipeline = { id: 456, project_id: 90164319, ref: 'main', status: 'pending', web_url: 'https://gitlab.com/hometradescompany-director/atlas-compute/-/pipelines/456' };
function deps(): GitLabSmokeDeps {
  return { actorId, authorize: vi.fn(async () => {}), config: vi.fn(async () => config), claim: vi.fn(async () => 'claimed' as const), record: vi.fn(async () => true), fetch: vi.fn<typeof fetch>(async () => Response.json(pipeline, { status: 201 })) };
}
async function request(d: GitLabSmokeDeps) { const p = await previewGitLabSmoke(d); return { requestId, proof: p.proof!, confirmed: true as const }; }

describe('manual GitLab smoke boundary', () => {
  it('previews with zero provider, event or reservation writes', async () => {
    const d = deps(); expect(await previewGitLabSmoke(d)).toMatchObject({ ready: true, projectId: 90164319, ref: 'main' });
    expect(d.fetch).not.toHaveBeenCalled(); expect(d.claim).not.toHaveBeenCalled(); expect(d.record).not.toHaveBeenCalled();
  });
  it('denies unauthenticated and unauthorized operators before config or network', async () => {
    const d = deps(); vi.mocked(d.authorize).mockRejectedValue(new Error('Forbidden'));
    await expect(previewGitLabSmoke(d)).rejects.toThrow('Forbidden');
    await expect(triggerGitLabSmoke({ requestId, proof: 'x', confirmed: true }, d)).rejects.toThrow('Forbidden');
    expect(d.config).not.toHaveBeenCalled(); expect(d.claim).not.toHaveBeenCalled(); expect(d.fetch).not.toHaveBeenCalled();
  });
  it('refuses missing configuration without external work', async () => {
    const d = deps(); vi.mocked(d.config).mockResolvedValue(null);
    expect(await previewGitLabSmoke(d)).toMatchObject({ ready: false, proof: null });
    await expect(triggerGitLabSmoke({ requestId, proof: 'x', confirmed: true }, d)).rejects.toThrow('configuration');
    expect(d.claim).not.toHaveBeenCalled(); expect(d.fetch).not.toHaveBeenCalled();
  });
  it.each(['ref', 'projectId', 'commands', 'token', 'variables'])('rejects caller-controlled %s', field => {
    expect(GitLabSmokeRequestSchema.safeParse({ requestId, proof: 'x', confirmed: true, [field]: 'malicious' }).success).toBe(false);
  });
  it('requires explicit confirmation', () => expect(GitLabSmokeRequestSchema.safeParse({ requestId, proof: 'x', confirmed: false }).success).toBe(false));
  it('requires genuine preview bound to actor and project', async () => {
    const d = deps(); const r = await request(d);
    await expect(triggerGitLabSmoke({ ...r, proof: `${r.proof}x` }, d)).rejects.toThrow('Preview');
    d.actorId = requestId;
    await expect(triggerGitLabSmoke(r, d)).rejects.toThrow('Preview');
    d.actorId = actorId; vi.mocked(d.config).mockResolvedValue({ ...config, projectId: 99 });
    await expect(triggerGitLabSmoke(r, d)).rejects.toThrow('configuration');
    expect(d.claim).not.toHaveBeenCalled(); expect(d.fetch).not.toHaveBeenCalled();
  });
  it('refuses any configured project other than the approved numeric target', async () => {
    const d = deps(); vi.mocked(d.config).mockResolvedValue({ ...config, projectId: 99 });
    expect(await previewGitLabSmoke(d)).toMatchObject({ ready: false, proof: null });
    await expect(triggerGitLabSmoke({ requestId, proof: 'x', confirmed: true }, d)).rejects.toThrow('configuration');
    expect(d.claim).not.toHaveBeenCalled(); expect(d.fetch).not.toHaveBeenCalled();
  });
  it('expires the preview after five minutes', async () => {
    const d = deps(); const r = await request(d); vi.useFakeTimers(); vi.setSystemTime(Date.now() + 300001);
    try { await expect(triggerGitLabSmoke(r, d)).rejects.toThrow('Preview'); expect(d.fetch).not.toHaveBeenCalled(); } finally { vi.useRealTimers(); }
  });
  it('posts only the fixed GitLab.com project, main and token in a server body', async () => {
    const d = deps(); const result = await triggerGitLabSmoke(await request(d), d);
    expect(d.claim).toHaveBeenCalledWith(requestId, 90164319);
    expect(d.fetch).toHaveBeenCalledTimes(1);
    const [url, options] = vi.mocked(d.fetch).mock.calls[0]!;
    expect(url).toBe('https://gitlab.com/api/v4/projects/90164319/trigger/pipeline');
    expect(options).toMatchObject({ method: 'POST', redirect: 'error' });
    expect(options?.body).toBeInstanceOf(URLSearchParams);
    expect(Array.from((options?.body as URLSearchParams).keys())).toEqual(['token', 'ref']);
    expect(result).toMatchObject({ state: 'queued', pipelineId: 456, pipelineUrl: pipeline.web_url, auditRecorded: true });
    expect(JSON.stringify(result)).not.toContain(config.token);
  });
  it.each(['duplicate', 'cooldown'] as const)('blocks %s before sending', async state => {
    const d = deps(); vi.mocked(d.claim).mockResolvedValue(state);
    expect(await triggerGitLabSmoke(await request(d), d)).toMatchObject({ state }); expect(d.fetch).not.toHaveBeenCalled();
  });
  it('fails closed when the durable guard cannot commit', async () => {
    const d = deps(); vi.mocked(d.claim).mockRejectedValue(new Error('Guard unavailable'));
    await expect(triggerGitLabSmoke(await request(d), d)).rejects.toThrow('Guard'); expect(d.fetch).not.toHaveBeenCalled();
  });
  it('never retries a timeout or emits private exception text', async () => {
    const d = deps(); vi.mocked(d.fetch).mockRejectedValue(new Error(config.token));
    const r = await triggerGitLabSmoke(await request(d), d);
    expect(r).toMatchObject({ state: 'unknown', pipelineId: null, pipelineUrl: null }); expect(d.fetch).toHaveBeenCalledTimes(1); expect(JSON.stringify(r)).not.toContain(config.token);
  });
  it.each([400, 401, 403, 404, 429, 500])('discards HTTP %s bodies and never retries', async status => {
    const d = deps(); vi.mocked(d.fetch).mockResolvedValue(new Response(config.token, { status }));
    const r = await triggerGitLabSmoke(await request(d), d);
    expect(r).toMatchObject({ httpStatus: status, state: status < 500 ? 'refused' : 'unknown' }); expect(d.fetch).toHaveBeenCalledTimes(1); expect(JSON.stringify(r)).not.toContain(config.token);
  });
  it('does not invent receipt IDs from malformed or oversized bodies', async () => {
    for (const response of [Response.json({ ...pipeline, project_id: 999 }), new Response('x'.repeat(65537)), new Response('invalid json')]) {
      const d = deps(); vi.mocked(d.fetch).mockResolvedValue(response);
      expect(await triggerGitLabSmoke(await request(d), d)).toMatchObject({ state: 'unknown', pipelineId: null, pipelineUrl: null });
    }
  });
  it('does not repeat an accepted dispatch when audit acknowledgement fails', async () => {
    const d = deps(); vi.mocked(d.record).mockRejectedValue(new Error('audit unavailable'));
    expect(await triggerGitLabSmoke(await request(d), d)).toMatchObject({ state: 'queued', pipelineId: 456, auditRecorded: false }); expect(d.fetch).toHaveBeenCalledTimes(1);
  });
  it('rejects a provider link that echoes the trigger credential', async () => {
    const d = deps(); vi.mocked(d.fetch).mockResolvedValue(Response.json({ ...pipeline, web_url: `https://gitlab.com/${config.token}/smoke/-/pipelines/456` }));
    const r = await triggerGitLabSmoke(await request(d), d);
    expect(r).toMatchObject({ state: 'unknown', pipelineId: null, pipelineUrl: null }); expect(JSON.stringify(r)).not.toContain(config.token);
  });
  it('a replay sends only one pipeline even across simultaneous callers', async () => {
    const d = deps(); const seen = new Set<string>();
    d.claim = vi.fn(async id => { if (seen.has(id)) return 'duplicate'; seen.add(id); return 'claimed'; });
    const r = await request(d); const results = await Promise.all([triggerGitLabSmoke(r, d), triggerGitLabSmoke(r, d)]);
    expect(results.map(v => v.state).sort()).toEqual(['duplicate', 'queued']); expect(d.fetch).toHaveBeenCalledTimes(1);
  });
});

describe('provider status and link evidence', () => {
  it.each([['created', 'queued'], ['pending', 'queued'], ['running', 'running'], ['success', 'succeeded'], ['failed', 'failed'], ['manual', 'blocked'], ['canceled', 'canceled'], ['future', 'unknown']])('maps %s to %s', (status, state) => expect(parseGitLabPipeline({ ...pipeline, status }, 90164319)?.state).toBe(state));
  it.each(['https://evil.test/x/-/pipelines/456', `${pipeline.web_url}?token=secret`, 'https://gitlab.com/hometradescompany-director/atlas-compute/-/pipelines/999', 'https://user:pass@gitlab.com/x/-/pipelines/456'])('rejects unsafe or mismatched link %s', web_url => expect(parseGitLabPipeline({ ...pipeline, web_url }, 90164319)).toBeNull());
  it('rejects another namespace even when project and pipeline IDs match', () => {
    expect(parseGitLabPipeline({ ...pipeline, web_url: 'https://gitlab.com/another/project/-/pipelines/456' }, 90164319)).toBeNull();
  });
  it('rejects a different ref', () => expect(parseGitLabPipeline({ ...pipeline, ref: 'other' }, 90164319)).toBeNull());
});

describe('deployment and durable guard contract', () => {
  it('database guard is atomic, durable, server-only and has no schedule', () => {
    const sql = readFileSync('drizzle/migrations/0010_atlas_gitlab_smoke_claim.sql', 'utf8');
    expect(sql).toContain('pg_advisory_xact_lock'); expect(sql).toContain("interval '2 minutes'"); expect(sql).toContain("'ci.gitlab.claim:'");
    expect(sql).toContain('FROM PUBLIC, anon, authenticated'); expect(sql).toContain('TO service_role'); expect(sql).not.toContain('cron.schedule');
  });
  it('smoke job is bounded and cannot clone or auto-run on pushes', () => {
    const yaml = readFileSync('docs/integration/gitlab/atlas-smoke.gitlab-ci.yml', 'utf8');
    expect(yaml).toContain('GIT_STRATEGY: none'); expect(yaml).toContain('timeout: 2 minutes'); expect(yaml).toContain('retry: 0'); expect(yaml).toContain('saas-linux-small-amd64'); expect(yaml).toContain('CI_PIPELINE_SOURCE == "trigger"'); expect(yaml).not.toMatch(/git clone|github\.com|include:|services:/);
  });
  it('operator role errors remain fail-closed', async () => {
    const rpc = vi.fn(async () => ({ data: true, error: 'database unavailable' }));
    await expect(requireGitHubOwner({ rpc }, actorId)).rejects.toThrow('Forbidden');
  });
});
