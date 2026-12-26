import { createFileRoute } from '@tanstack/react-router';
import { getCookie, setCookie } from '@tanstack/react-start/server';

export const Route = createFileRoute('/api/public/github/authorize-callback')({
  server: { handlers: { GET: async ({ request }) => {
    const headers = { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'" };
    try {
      const url = new URL(request.url);
      if (url.searchParams.has('error') || url.searchParams.getAll('state').length !== 1 || url.searchParams.getAll('code').length !== 1) throw new Error('refused');
      const { stageCallback } = await import('@/modules/software/github-delegated.server');
      const { delegatedDeps } = await import('@/modules/software/github-delegated-store.server');
      const result = await stageCallback({ state: url.searchParams.get('state') ?? '', code: url.searchParams.get('code') ?? '', browser: getCookie('atlas-github-browser') ?? '', origin: url.origin }, delegatedDeps());
      setCookie('atlas-github-attempt', result.id, { httpOnly: true, secure: url.protocol === 'https:', sameSite: url.protocol === 'https:' ? 'none' : 'lax', path: '/', maxAge: 600 });
      return new Response(null, { status: 303, headers: { ...headers, Location: result.origin + '/more/cloud' } });
    } catch {
      return new Response('GitHub authorization could not be verified. Return to Atlas Cloud Console and reconnect.', { status: 400, headers });
    }
  } } },
});
