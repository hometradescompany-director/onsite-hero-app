import { requireGitHubOwner, type GitHubOwnerClient } from './github-direct.server';
import { GITLAB_TRIGGER_SECRET, type GitLabSmokeDeps } from './gitlab-smoke.server';
import { readSecretManager } from '@/modules/secrets/root.server';
import { supabaseAdmin } from '@/integrations/supabase/client.server';

/** Existing owner/admin operators with active organisation stewardship; not workspace membership alone. */
export function gitLabSmokeDeps(client: GitHubOwnerClient, actorId: string): GitLabSmokeDeps {
  return {
    actorId, authorize: () => requireGitHubOwner(client, actorId), fetch,
    config: async () => {
      const project = process.env['ATLAS_GITLAB_PROJECT_ID'] ?? '';
      const root = process.env['ATLAS_ROOT_SECRET'] ?? '';
      if (!/^[1-9][0-9]{0,14}$/.test(project) || !root) return null;
      // Existing secure configuration: explicit project secret wins, otherwise fixed Secret Manager name.
      const configured = process.env['ATLAS_GITLAB_PIPELINE_TRIGGER_TOKEN'];
      const bytes = configured ? null : await readSecretManager(GITLAB_TRIGGER_SECRET);
      const token = configured ?? (bytes ? new TextDecoder().decode(bytes).trim() : '');
      return { projectId: Number(project), token, root };
    },
    claim: async (requestId, projectId) => {
      const { data, error } = await supabaseAdmin.rpc('claim_atlas_gitlab_smoke', { p_request: requestId, p_actor: actorId, p_project: projectId });
      if (error || !['claimed', 'duplicate', 'cooldown'].includes(String(data))) throw new Error('Duplicate guard unavailable. Nothing triggered.');
      return data as 'claimed' | 'duplicate' | 'cooldown';
    },
    record: async receipt => {
      const { error } = await supabaseAdmin.from('system_events').insert({ name: 'ci.gitlab.observed', pillar: 'operations', actor_user_id: actorId, cell_kind: 'gitlab_pipeline', cell_id: receipt.requestId, dedup_key: `ci.gitlab.observed:${receipt.requestId}`, payload: { ...receipt, auditRecorded: true } });
      return !error;
    },
  };
}
