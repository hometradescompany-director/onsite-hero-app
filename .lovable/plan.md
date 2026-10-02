# Atlas assistant-connector (MCP) readiness — inspection report, 2 Oct 2026

Inspection only. Nothing was edited, installed, migrated, deployed or published. Checked against the 29 Aug readiness map.

## 1. Already solved

- **Connector is live in code and the catalog matches.** The server definition registers 29 tools. The generated catalog has the same 29 names, in the same order, using SDK 0.26.1. It mounts at `/mcp` with the backend's direct sign-in issuer and audience `authenticated`.
- **Every tool declares whether it changes data.** 17 tools say read-only. 12 say they write data, and none says it deletes anything.
- **Staff-only checks exist for most money and job writes.** 8 write tools check `is_staff` up front through `requireStaff` before touching data: job status, invoice, deposit, payment, and the three reminder tools. RLS still enforces this underneath.
- **No admin key anywhere.** No tool code uses the service-role key or an admin client. Every call acts as the signed-in user.
- **The OpenAI packaging now exists.** This is new since the map. It includes `plugins/atlas/` (plugin manifest, Atlas Continuity skill, README, registration handoff) and `.agents/plugins/marketplace.json`. The README says the plugin only handles packaging and points to `/mcp`. It does not copy tools.

## 2. Still genuinely open

1. **No tests over the connector code.** No test imports `src/lib/mcp`. Changes to tools or the catalog are still invisible to CI.
2. **Read and write tools share one list.** No structure keeps a write tool out of a "read-only" profile.
3. **4 write tools have no staff check up front:** `create_lead`, `upload_job_photo`, `export_invoices`, and `generate_quote_pdf` / `generate_invoice_pdf`. They rely on RLS alone. Whether that is right is a policy question for you, not a bug I've confirmed.
4. **Two separate authority vocabularies.** Connector tools don't go through `src/modules/permissions`. Gateway capabilities (`verb:subject_kind`) apply only to gateway tokens.
5. **No gateway client or capability grant has been issued for an assistant caller.**
6. **Not declared as a federation edge.** The connector appears only as an interface string on the Atlas software-registry row ("MCP server"). It is not a declared plugin/edge with an edge state.
7. **External registration is still pending:** checks against the published endpoint, the ChatGPT developer-mode connection, and capturing the `plugin_asdk_app…` ID. All of these are outside repository code.

## 3. Stale assumptions in the map

- **"29 tools in `tools/`":** the folder has 33 files. 4 are helpers (`document-pdf`, `invoice-reminder`, `job-photo`, `job-write`), so the tool count of 29 is still right.
- **Read-safe list:** it leaves out `get_job_photo`, which is annotated read-only. The real read set is 17, not 16.
- **"MCP tools bypass permissions and rely on RLS alone":** this is now only partly true, since 8 write tools have an explicit staff check.
- **The map assumes no plugin package exists.** One does now, so the V0 shape should reuse `plugins/atlas/` rather than plan a new one.
- **SDK version:** the project is pinned to 0.26.x, so newer SDK behaviour (such as rejecting unknown input keys in 3.x) doesn't apply. Upgrading is not needed for the next slice.
- **"Gateway has only `event-ingest.test.ts`":** still true.

## 4. Recommended next slice (smallest, lowest risk)

**A connector catalog contract test plus a read-only profile constant.** This touches no runtime, database, authorisation, publishing or packages.

- Add `src/lib/mcp/profiles.ts`, which exports `READ_ONLY_TOOL_NAMES` (the 17 read tools). It is a declaration only, and the server's `tools` list stays unchanged.
- Add `src/lib/mcp/__tests__/catalog.contract.test.ts`, which asserts:
  - every registered tool has a unique name, a title, a description and explicit `readOnlyHint`
  - every name in `READ_ONLY_TOOL_NAMES` is registered with `readOnlyHint: true`, and no write tool is in it
  - the names in `.lovable/mcp/manifest.json` exactly match the registered tools (catches catalog drift)
  - tools in a staff-gated write list import `requireStaff` (a static check that keeps the 8-tool guard from silently regressing)
- Run the test once along with typecheck. Unit tests write nothing, so no dry-run gate applies.

## Explicitly deferred (not part of this slice)

- Whether the 4 unguarded write tools should become staff-only (a policy decision).
- Unifying connector authority with the permissions module or gateway capabilities.
- Issuing a gateway client or capability for an assistant caller.
- Declaring the plugin in the federation contract/registry and its edge state.
- Splitting the live server into separate read and write endpoints.
- Publishing, verifying the external endpoint, and ChatGPT registration.
- The three open steward-table read-policy warnings from earlier, which are still waiting on your decision.
