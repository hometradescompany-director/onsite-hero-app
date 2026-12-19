import { createServerFn } from '@tanstack/react-start';
import { setResponseHeader } from '@tanstack/react-start/server';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { GitHubProbeSchema } from '@/modules/software/github-direct';
export const probeAtlasGitHubConnector = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => GitHubProbeSchema.parse(input))
  .handler(async ({ context, data }) => {
    setResponseHeader('Cache-Control', 'no-store');
    const { requireGitHubOwner } = await import('@/modules/software/github-direct.server');
    const { probeGitHubConnector } = await import('@/modules/software/github-connector.server');
    return probeGitHubConnector(data, { authorize: () => requireGitHubOwner(context.supabase, context.userId), connectionKey: process.env['GITHUB_API_KEY'], platformKey: process.env['LOVABLE_API_KEY'], fetch });
  });
