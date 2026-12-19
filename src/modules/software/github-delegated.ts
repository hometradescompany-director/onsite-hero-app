import { z } from 'zod';
export const GITHUB_EXPECTED_LOGIN = 'hometradescompany-director';
export const GITHUB_CALLBACK_PATH = '/api/public/github/authorize-callback';
export const GITHUB_AUTH_ORIGINS = [
  'https://endless-technologies.tech', 'https://www.endless-technologies.tech',
  'https://hometradesco.com.au', 'https://www.swarm.enterprises',
  'https://endless-technologies-tech.lovable.app',
  'https://id-preview--d387b620-9214-499c-9e87-1890a12131ad.lovable.app',
  'https://project--d387b620-9214-499c-9e87-1890a12131ad.lovable.app',
  'https://project--d387b620-9214-499c-9e87-1890a12131ad-dev.lovable.app',
] as const;
export const GitHubAppSetupSchema = z.object({
  clientId: z.string().regex(/^[A-Za-z0-9_.-]{1,100}$/),
  clientSecret: z.string().regex(/^[A-Za-z0-9_]{20,200}$/),
  dryRun: z.boolean(), confirmed: z.boolean(),
}).strict();
export type GitHubAppSetup = z.infer<typeof GitHubAppSetupSchema>;
export function githubAuthorizationOrigin(origin: string, local = false): string {
  if ((GITHUB_AUTH_ORIGINS as readonly string[]).includes(origin) || (local && origin === 'http://localhost:8080')) return origin;
  throw new Error('GitHub authorization must start on a registered Atlas domain.');
}
export function githubAppSetupPlan() {
  return { path: 'C', repository: `${GITHUB_EXPECTED_LOGIN}/atlas`, login: GITHUB_EXPECTED_LOGIN,
    callbacks: GITHUB_AUTH_ORIGINS.map(o => `${o}${GITHUB_CALLBACK_PATH}`),
    permissions: ['Metadata: read', 'Contents: read', 'Actions: read'],
    target: 'atlas-github-app-config', executionEnabled: false } as const;
}
