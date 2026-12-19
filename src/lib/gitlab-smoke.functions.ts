import { createServerFn } from '@tanstack/react-start';
import { setResponseHeader } from '@tanstack/react-start/server';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { GitLabSmokeRequestSchema } from '@/modules/software/gitlab-smoke';

export const previewAtlasGitLabSmoke = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    setResponseHeader('Cache-Control', 'private, no-store');
    const { gitLabSmokeDeps } = await import('@/modules/software/gitlab-smoke-store.server');
    const { previewGitLabSmoke } = await import('@/modules/software/gitlab-smoke.server');
    return previewGitLabSmoke(gitLabSmokeDeps(context.supabase, context.userId));
  });
export const triggerAtlasGitLabSmoke = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => GitLabSmokeRequestSchema.parse(input))
  .handler(async ({ context, data }) => {
    setResponseHeader('Cache-Control', 'private, no-store');
    const { gitLabSmokeDeps } = await import('@/modules/software/gitlab-smoke-store.server');
    const { triggerGitLabSmoke } = await import('@/modules/software/gitlab-smoke.server');
    return triggerGitLabSmoke(data, gitLabSmokeDeps(context.supabase, context.userId));
  });
