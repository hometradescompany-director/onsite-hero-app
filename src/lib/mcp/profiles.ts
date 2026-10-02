import { mcpTools } from "./index";

/**
 * Read-only MCP tool profile.
 *
 * Declaration only: this does not split the live server or change its
 * runtime tool list. It names the tools whose registered annotations mark
 * them read-only (`readOnlyHint: true`), derived from the actual tool
 * definitions so it cannot drift from the catalog without a test failing.
 *
 * Intended consumers: future gateway capability mapping and assistant-facing
 * tool filtering. Until those exist, treat this as documentation verified by
 * src/lib/mcp/__tests__/catalog.contract.test.ts.
 */
export const READ_ONLY_TOOL_NAMES: readonly string[] = mcpTools
  .filter((tool) => tool.annotations?.readOnlyHint === true)
  .map((tool) => tool.name);
