import { z } from 'zod';

export const GITLAB_SMOKE_REF = 'main';
export const GITLAB_SMOKE_PROJECT_ID = 90164319;
export const GITLAB_SMOKE_NAMESPACE = 'hometradescompany-director/atlas-compute';
export const GitLabSmokeRequestSchema = z.object({ requestId: z.uuid(), proof: z.string().min(1).max(2000), confirmed: z.literal(true) }).strict();
export type GitLabSmokeRequest = z.infer<typeof GitLabSmokeRequestSchema>;
export const GitLabSmokeReceiptSchema = z.object({
  requestId: z.uuid(), projectId: z.number().int().positive(), ref: z.literal('main'),
  state: z.enum(['queued', 'running', 'succeeded', 'failed', 'canceled', 'blocked', 'unknown', 'refused']),
  pipelineId: z.number().int().positive().nullable(), pipelineUrl: z.string().nullable(),
  httpStatus: z.number().int().nullable(), observedAt: z.string(), auditRecorded: z.boolean(),
}).strict();
export type GitLabSmokeReceipt = z.infer<typeof GitLabSmokeReceiptSchema>;
export interface GitLabSmokePreview { ready: boolean; projectId: number | null; ref: typeof GITLAB_SMOKE_REF; proof: string | null; detail: string; }

/** Only provider metadata for the configured project survives this boundary. */
export function parseGitLabPipeline(body: unknown, projectId: number) {
  const parsed = z.object({ id: z.number().int().positive().safe(), project_id: z.literal(projectId), ref: z.literal(GITLAB_SMOKE_REF), status: z.string(), web_url: z.string().max(500) }).safeParse(body);
  if (!parsed.success) return null;
  const p = parsed.data;
  // GitLab.com only; no query strings, credentials, ports or invented URLs.
  if (projectId !== GITLAB_SMOKE_PROJECT_ID || p.web_url !== `https://gitlab.com/${GITLAB_SMOKE_NAMESPACE}/-/pipelines/${p.id}`) return null;
  const state: GitLabSmokeReceipt['state'] = p.status === 'success' ? 'succeeded' : p.status === 'running' ? 'running' : p.status === 'failed' ? 'failed' : p.status === 'canceled' ? 'canceled' : ['created', 'waiting_for_resource', 'preparing', 'pending', 'scheduled'].includes(p.status) ? 'queued' : ['manual', 'skipped'].includes(p.status) ? 'blocked' : 'unknown';
  return { pipelineId: p.id, pipelineUrl: p.web_url, state };
}
