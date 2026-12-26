import { probeGitHubDirect, type GitHubDirectDeps } from './github-direct.server';
import type { GitHubProbeInput } from './github-direct';
/** Explicit Path B only. Never reads Path A or C credentials. */
export async function probeGitHubConnector(input: GitHubProbeInput, deps: Omit<GitHubDirectDeps, 'read'> & { connectionKey: string | undefined; platformKey: string | undefined }) {
  return probeGitHubDirect(input, {
    authorize: deps.authorize,
    read: async () => deps.connectionKey && deps.platformKey ? new TextEncoder().encode('connector-present') : null,
    fetch: async (url, init) => {
      const target = new URL(String(url));
      if (target.origin !== 'https://api.github.com') throw new Error('GitHub host refused.');
      const headers = new Headers(init?.headers);
      headers.set('Authorization', `Bearer ${deps.platformKey}`);
      headers.set('X-Connection-Api-Key', deps.connectionKey!);
      return deps.fetch(`https://connector-gateway.lovable.dev/github${target.pathname}${target.search}`, { ...init, headers });
    },
  });
}
