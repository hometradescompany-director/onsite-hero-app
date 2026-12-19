import { hash, seal, unseal, type AppConfig } from './github-delegated.server';
import type { GitHubAppSetup } from './github-delegated';
async function proofConfig(root: Uint8Array): Promise<AppConfig> {
  if (root.length < 16) throw new Error('Atlas root unavailable.');
  const encryptionKey = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new Uint8Array(root))), b => b.toString(16).padStart(2, '0')).join('');
  return { encryptionKey, clientId: 'unused', clientSecret: 'unused' };
}
async function planHash(input: GitHubAppSetup, ownerId: string) { return hash(JSON.stringify([ownerId, input.clientId, input.clientSecret])); }
export async function setupPreviewProof(input: GitHubAppSetup, ownerId: string, root: Uint8Array, now = Date.now()) {
  return seal(JSON.stringify({ digest: await planHash(input, ownerId), expiresAt: now + 600000 }), await proofConfig(root), 'github-app-setup-preview');
}
export async function verifySetupPreview(proof: string, input: GitHubAppSetup, ownerId: string, root: Uint8Array, now = Date.now()) {
  try {
    const parsed: unknown = JSON.parse(await unseal(proof, await proofConfig(root), 'github-app-setup-preview'));
    if (!parsed || typeof parsed !== 'object') return false;
    const p = parsed as Record<string, unknown>;
    return p['digest'] === await planHash(input, ownerId) && typeof p['expiresAt'] === 'number' && p['expiresAt'] > now;
  } catch { return false; }
}
