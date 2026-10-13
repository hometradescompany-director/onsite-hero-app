/** Discovery extends the existing HTTP server. It owns no identity/event store,
 * admission authority, game engine or background agent runtime. */
export function buildRuntimeDescriptor() {
  return {
    contract: 'atlas-runtime/v0' as const,
    deployment: { logicalId: 'atlas-primary', standing: 'declared', replicas: 'not_observed' },
    spine: ['Identity', 'Events', 'Relationships', 'Evidence', 'Stewardship'],
    entry: { projectionPath: '/atlas/map', standing: 'declared', authentication: 'existing_route_policy' },
    admission: { standing: 'not_exposed', reason: 'Discovery does not issue a capability or sandbox admission.' },
    readiness: { durableAgentRuntime: 'not_verified', restartRecovery: 'not_verified', isolation: 'not_verified' },
    grantsAuthority: false,
  };
}
export function handleRuntimeDiscovery(request: Request): Response | null {
  const path = new URL(request.url).pathname;
  if (path !== '/.well-known/atlas-runtime' && path !== '/api/runtime/readiness') return null;
  const headers = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' };
  if (request.method !== 'GET') return new Response(JSON.stringify({ code: 'method_not_allowed', grantsAuthority: false }), { status: 405, headers: { ...headers, allow: 'GET' } });
  if (path === '/api/runtime/readiness') return new Response(JSON.stringify({ contract: 'atlas-runtime-readiness/v0', status: 'activation_unverified', httpHandler: 'responding', durableAgentRuntime: 'not_verified', grantsAuthority: false }), { status: 503, headers });
  return new Response(JSON.stringify(buildRuntimeDescriptor()), { status: 200, headers });
}
