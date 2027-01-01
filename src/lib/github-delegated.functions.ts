import { createServerFn } from '@tanstack/react-start';
import { getCookie, setCookie, deleteCookie, getRequest, setResponseHeader } from '@tanstack/react-start/server';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { GitHubAppSetupSchema } from '@/modules/software/github-delegated';
import { GitHubProbeSchema } from '@/modules/software/github-direct';

export const saveAtlasGitHubApp = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => GitHubAppSetupSchema.parse(input))
  .handler(async ({ data, context }) => {
    setResponseHeader('Cache-Control', 'no-store');
    const { delegatedDeps } = await import('@/modules/software/github-delegated-store.server');
    const { saveAppSetup } = await import('@/modules/software/github-delegated.server');
    let phase: 'authorize' | 'root' | 'preview' | 'setup' = 'authorize';
    try {
      const deps = delegatedDeps(context.supabase, context.userId);
      await deps.authorize();
      phase = 'root';
      const { resolveRoot } = await import('@/modules/secrets/root.server');
      const { setupPreviewProof, verifySetupPreview } = await import('@/modules/software/github-setup-proof.server');
      const root = await resolveRoot({ allowMint: false });
      if (!root.bytes) throw new Error('Atlas root unavailable.');
      phase = 'preview';
      if (!data.dryRun) {
        const proof = getCookie('atlas-github-setup-preview') ?? '';
        deleteCookie('atlas-github-setup-preview', { path: '/' });
        if (!await verifySetupPreview(proof, data, context.userId, root.bytes)) throw new Error('Preview this exact configuration first.');
      }
      phase = 'setup';
      const result = await saveAppSetup(data, deps);
      if (data.dryRun) {
        const local = new URL(getRequest().url).origin === 'http://localhost:8080' && process.env['NODE_ENV'] === 'development';
        setCookie('atlas-github-setup-preview', await setupPreviewProof(data, context.userId, root.bytes), { httpOnly: true, secure: !local, sameSite: local ? 'lax' : 'none', maxAge: 600, path: '/' });
      }
      return result;
    }
    catch {
      // Typed, fixed guidance only; never return provider errors, proof or credentials.
      const message = phase === 'authorize' ? 'GitHub App setup requires verified Atlas owner/admin and active-organisation stewardship.'
        : phase === 'root' ? 'Atlas root unavailable. No GitHub App configuration write was attempted.'
        : phase === 'preview' ? 'Exact configuration preview missing, expired or invalid. No configuration write was attempted.'
        : 'GitHub App configuration refused or unavailable. Check delegated connection before another save; existing configuration cannot be overwritten.';
      throw new Error(message);
    }
  });
export const beginAtlasGitHubAuthorization = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    setResponseHeader('Cache-Control', 'no-store');
    const { delegatedDeps } = await import('@/modules/software/github-delegated-store.server');
    const { beginAuthorization } = await import('@/modules/software/github-delegated.server');
    const request = getRequest(), origin = request.headers.get('origin') ?? new URL(request.url).origin;
    const local = process.env['NODE_ENV'] === 'development' && origin === 'http://localhost:8080';
    try {
      const result = await beginAuthorization(origin, delegatedDeps(context.supabase, context.userId), Date.now(), local);
      setCookie('atlas-github-browser', result.browser, { httpOnly: true, secure: !local, sameSite: local ? 'lax' : 'none', path: '/', maxAge: 600 });
      deleteCookie('atlas-github-attempt', { path: '/' });
      return { url: result.url, executionEnabled: false };
    } catch { throw new Error('GitHub authorization could not start. Check app setup, Atlas ownership and registered domain.'); }
  });
export const completeAtlasGitHubAuthorization = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    setResponseHeader('Cache-Control', 'no-store');
    const { delegatedDeps } = await import('@/modules/software/github-delegated-store.server');
    const { completeAuthorization } = await import('@/modules/software/github-delegated.server');
    const id = getCookie('atlas-github-attempt') ?? '', browser = getCookie('atlas-github-browser') ?? '';
    try { return await completeAuthorization(id, browser, delegatedDeps(context.supabase, context.userId)); }
    catch { throw new Error('GitHub authorization refused, expired or unavailable. Confirm the expected GitHub account and app installation, then reconnect. No fallback was used.'); }
    finally { deleteCookie('atlas-github-attempt', { path: '/' }); deleteCookie('atlas-github-browser', { path: '/' }); }
  });
export const getAtlasGitHubDelegatedStatus = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    setResponseHeader('Cache-Control', 'no-store');
    const { delegatedDeps } = await import('@/modules/software/github-delegated-store.server');
    const { delegatedStatus } = await import('@/modules/software/github-delegated.server');
    try { return await delegatedStatus(delegatedDeps(context.supabase, context.userId)); }
    catch { throw new Error('GitHub delegated status unavailable.'); }
  });
export const probeAtlasGitHubDelegated = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => GitHubProbeSchema.parse(input))
  .handler(async ({ context, data }) => {
    setResponseHeader('Cache-Control', 'no-store');
    const { delegatedDeps } = await import('@/modules/software/github-delegated-store.server');
    const { probeDelegated } = await import('@/modules/software/github-delegated.server');
    return probeDelegated(data, delegatedDeps(context.supabase, context.userId));
  });
