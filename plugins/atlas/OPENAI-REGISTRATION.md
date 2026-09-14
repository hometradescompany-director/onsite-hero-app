# Atlas OpenAI Registration Handoff

This file records the external registration seam that cannot be completed from repository code alone.

## 1. Deploy and verify Atlas MCP

Publish the current Atlas/Lovable build to its production host.

Verify the public HTTPS MCP endpoint at the deployed host with the `/mcp` path. Do not infer success from DNS or a deployment button alone. Confirm that the endpoint initializes, tool discovery works, and authentication discovery resolves correctly.

Recommended direct check:

```bash
npx @modelcontextprotocol/inspector@latest
```

Exercise representative read, write, empty-result, missing-identifier, invalid-input, and unauthorized cases.

## 2. Register the MCP connection in ChatGPT

In ChatGPT:

1. Open **Settings**.
2. Open **Security and login**.
3. Enable **Developer mode**.
4. Open **ChatGPT Plugins**.
5. Select the plus button.
6. Create a connection using the verified public MCP URL, including `/mcp`.
7. Review the tools and metadata ChatGPT discovers.

## 3. Capture the OpenAI technical connection ID

After ChatGPT creates the MCP connection, copy the technical identifier from the browser URL. It begins with:

```text
plugin_asdk_app...
```

Do not substitute the user-facing connection name or invent an identifier.

## 4. Wire the registered connection into this plugin

Create `plugins/atlas/.app.json` using the exact registered connection mapping required by OpenAI for the issued identifier.

Then add this field to `plugins/atlas/.codex-plugin/plugin.json`:

```json
"apps": "./.app.json"
```

Review both files together and confirm the mapping points to the intended Atlas MCP connection.

## 5. Test the complete installed plugin

Test at least:

- direct requests that should select a known Atlas tool;
- indirect requests expressing the same intent;
- follow-ups that reuse identifiers returned earlier;
- write actions that must preserve authorization/confirmation boundaries;
- unsupported requests that should not call a tool;
- continuity recovery where the bundled skill should recover context without inventing missing history;
- architecture requests where the System Architect gate should prefer reuse over duplication.

Preserve the evaluation prompts, outputs, failures, tool selections, and correction events so versions can be compared.

## 6. Publish boundary

Only call the plugin MCP-backed when all of the following are established:

- production endpoint is reachable over HTTPS;
- MCP initialization and tool discovery succeed;
- authentication discovery succeeds;
- the real `plugin_asdk_app...` identifier is wired into `.app.json`;
- plugin installation succeeds;
- representative read/write/refusal tests have been exercised.

Until then the plugin package is a valid skill-bearing scaffold with an unwired registered-MCP relationship.
