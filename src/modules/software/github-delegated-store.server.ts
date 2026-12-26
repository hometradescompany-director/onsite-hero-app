import type { DelegatedAttempt, DelegatedDeps } from './github-delegated.server';
import { requireGitHubOwner, type GitHubOwnerClient } from './github-direct.server';
import { readSecretManager, createSecretManagerSecret } from '@/modules/secrets/root.server';
import { supabaseAdmin } from '@/integrations/supabase/client.server';
import { adminEmitEvents } from '@/modules/steward/lib/admin-emit';

function attempt(row: { id: string; owner_id: string; state_hash: string; browser_hash: string; origin: string; sealed_verifier: string; sealed_code: string | null; expires_at: string; phase: string }): DelegatedAttempt {
  if (!['pending', 'callback', 'consumed'].includes(row.phase)) throw new Error('Authorization attempt invalid.');
  return { id: row.id, ownerId: row.owner_id, stateHash: row.state_hash, browserHash: row.browser_hash, origin: row.origin, sealedVerifier: row.sealed_verifier, sealedCode: row.sealed_code, expiresAt: row.expires_at, phase: row.phase as DelegatedAttempt['phase'] };
}
function check(error: unknown) { if (error) throw new Error('GitHub authorization storage unavailable.'); }
/** Public callbacks use only hashed state + browser binding. All other methods require authenticated owner checks first. */
export function delegatedDeps(client?: GitHubOwnerClient, ownerId = ''): DelegatedDeps {
  return {
    ownerId, authorize: async () => { if (!client || !ownerId) throw new Error('Unauthorized'); await requireGitHubOwner(client, ownerId); },
    read: readSecretManager, write: createSecretManagerSecret, fetch,
    audit: async action => (await adminEmitEvents({ name: 'secret.provider_key.saved', pillar: 'steward', cellKind: 'secret_descriptor', cellId: action === 'config' ? 'GITHUB_ATLAS_APP_CONFIG' : 'GITHUB_ATLAS_APP_CREDENTIAL', payload: { path: 'C', source: 'secret_manager', action, execution_enabled: false } }, { actorUserId: ownerId })) === 1,
    insert: async a => {
      const cleanup = await supabaseAdmin.from('github_delegated_attempts').delete().lt('expires_at', new Date().toISOString()); check(cleanup.error);
      const { error } = await supabaseAdmin.from('github_delegated_attempts').insert({ id: a.id, owner_id: a.ownerId, state_hash: a.stateHash, browser_hash: a.browserHash, origin: a.origin, sealed_verifier: a.sealedVerifier, expires_at: a.expiresAt }); check(error);
    },
    find: async stateHash => { const { data, error } = await supabaseAdmin.from('github_delegated_attempts').select('*').eq('state_hash', stateHash).maybeSingle(); check(error); return data ? attempt(data) : null; },
    stage: async (id, sealedCode) => { const { data, error } = await supabaseAdmin.from('github_delegated_attempts').update({ sealed_code: sealedCode, phase: 'callback' }).eq('id', id).eq('phase', 'pending').gt('expires_at', new Date().toISOString()).select('id').maybeSingle(); check(error); return !!data; },
    consume: async (id, userId, browserHash) => {
      const { data, error } = await supabaseAdmin.from('github_delegated_attempts').update({ phase: 'consumed' }).eq('id', id).eq('owner_id', userId).eq('browser_hash', browserHash).eq('phase', 'callback').gt('expires_at', new Date().toISOString()).select('*').maybeSingle(); check(error);
      if (!data) return null;
      const clear = await supabaseAdmin.from('github_delegated_attempts').delete().eq('id', id).eq('phase', 'consumed'); check(clear.error);
      return { ...attempt(data), phase: 'callback' };
    },
    lease: async holder => { const { data, error } = await supabaseAdmin.rpc('claim_github_delegated_lease', { p_holder: holder }); check(error); return data === true; },
    release: async holder => { const { error } = await supabaseAdmin.from('github_delegated_lease').delete().eq('name', 'credential').eq('holder', holder); check(error); },
  };
}
