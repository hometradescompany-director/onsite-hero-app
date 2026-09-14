# Atlas OpenAI Plugin

Atlas is packaged here as an OpenAI plugin composed of two existing capabilities rather than a new parallel system:

1. **Atlas Continuity skill** — the bundled workflow and decision layer for continuity, provenance, corrections, typed absence, authority boundaries, and the System Architect gate.
2. **Atlas MCP server** — the existing signed-in operational tool surface already implemented by this repository at `/mcp`.

## Architecture boundary

This plugin owns OpenAI packaging and distribution only.

It does not own Atlas registries, customer/job/business records, event history, authentication, or MCP tool implementations. Those remain owned by the existing Atlas runtime. The plugin references those capabilities instead of copying them.

- **Owns:** OpenAI plugin metadata and bundled skill instructions.
- **Knows:** the Atlas Continuity skill contract and the existing Atlas MCP contract.
- **Emits:** no new Atlas domain event family.
- **Relationships:** plugin → continuity skill; plugin → registered Atlas MCP connection.

## Current package state

The skill is bundled under `skills/atlas-continuity/` and the required plugin manifest is at `.codex-plugin/plugin.json`.

The repository already implements an MCP endpoint at `/mcp` with OAuth discovery and signed-in-user authorization. The intended production connection is the deployed Atlas host plus `/mcp`. The production URL must be verified after deployment before it is registered with OpenAI.

`.app.json` is intentionally absent for now. OpenAI assigns a technical connection identifier after a live MCP endpoint is registered in ChatGPT developer mode. That identifier begins with `plugin_asdk_app...`. Once issued, add `.app.json` with the real identifier and add `"apps": "./.app.json"` to `.codex-plugin/plugin.json`.

No fake connection ID should be committed.

## MLT note

A bounded continuity search found no adequate governing artifact defining an Atlas component named `MLT`. That is a retrieval result, not evidence that the term never existed.

The live repository already has MCP in the transport/integration role required by this plugin. No separate MLT transport has therefore been created. If a distinct historical MLT definition is later recovered, relate it to this architecture explicitly rather than silently rewriting the lineage.

## Next boundary

See `OPENAI-REGISTRATION.md`. The next external state transition is:

`deploy MCP → verify endpoint → register connection → receive plugin_asdk_app ID → wire .app.json → test → publish`
