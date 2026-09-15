import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { loadMigrationInventory } from './inventory.mjs'
import { validateBaseline } from './validate.mjs'

export function renderDashboard(result, baseline) {
  const m = result.metrics
  const boundary = baseline.records.release_boundary
  const separateState = boundary.atlas_homeflow_separate === true
    ? 'preserved'
    : 'missing or false — VIOLATION'
  const syncState = boundary.sync_enabled === false
    ? 'disabled'
    : boundary.sync_enabled === true
      ? 'enabled — VIOLATION'
      : 'missing or invalid — VIOLATION'
  const tokenState = boundary.operational_gateway_token_present === false
    ? 'absent'
    : boundary.operational_gateway_token_present === true
      ? 'present — VIOLATION'
      : 'missing or invalid — VIOLATION'
  const claimsState = boundary.approved_knowledge_claims === 0
    ? '0'
    : typeof boundary.approved_knowledge_claims === 'number'
      ? `${boundary.approved_knowledge_claims} — VIOLATION`
      : 'missing or invalid — VIOLATION'
  const helloWorldState = boundary.hello_world_declared === false
    ? 'no'
    : boundary.hello_world_declared === true
      ? 'yes — VIOLATION'
      : 'missing or invalid — VIOLATION'
  const purposeCount = m.corroborated_migration_purposes
  const standing = baseline.contradictions.entries
    .filter((entry) => entry.status === 'standing_inquiry' || entry.status === 'governed_unresolved')
    .sort((a, b) => a.id.localeCompare(b.id))
  const errors = [...result.errors].sort((a, b) =>
    `${a.code}:${a.ref ?? ''}`.localeCompare(`${b.code}:${b.ref ?? ''}`),
  )
  return `# Cohesion and Provenance Baseline Dashboard

> **GENERATED DERIVED PROJECTION — DO NOT EDIT.** Authority remains in the linked \`mem/\` records and immutable Git objects. Regenerate with \`npm run cohesion:dashboard\`.

## Compile result

| Measure | Value |
| --- | ---: |
| Validator result | ${result.ok ? 'PASS' : 'FAIL'} |
| Live migrations | ${m.live_migrations} |
| Inventoried migrations | ${m.inventoried_migrations} |
| Uninventoried migrations | ${m.uninventoried_migrations} |
| Orphaned inventory entries | ${m.orphaned_inventory_entries} |
| Unclassified detected contradictions | ${m.unclassified_contradictions} |
| Uncovered detected contradictions | ${m.uncovered_contradictions} |
| Ungoverned detected contradictions | ${m.ungoverned_contradictions} |
| Governed unresolved inquiries | ${m.governed_unresolved} |
| Open provenance debt | ${m.provenance_debt} |
| Corroborated migration purposes | ${purposeCount} |
| Critical finding records | ${m.critical_findings} |

“Zero” applies only to contradictions detected by the declared corpus and validator. It does **not** claim that hidden, undiscovered, or future contradictions do not exist.

## Standing constitutional inquiries

These are load-bearing governance, not backlog debt. No resolution quota or closure score applies.

| ID | Inquiry | Standing | Next test |
| --- | --- | --- | --- |
${standing.map((x) => `| ${x.id} | ${x.title} | ${x.status} | ${x.next_regeneration_test} |`).join('\n')}

## Release boundary

| Boundary | State |
| --- | --- |
| Atlas and HomeFlow separate | ${separateState} |
| Live synchronisation | ${syncState} |
| Operational gateway token | ${tokenState} |
| Approved knowledge claims | ${claimsState} |
| Hello, World declared by this baseline | ${helloWorldState} |
| Rollback posture | ${boundary.rollback} |

## Preserved ladders

- Layered progression (corroborated inference; originating exchange not locatable): **${baseline.records.ladders.layered_progression.value}**
- Learning ladder (distinct): **${baseline.records.ladders.learning_ladder.value}**
- Relationship continuity: ${baseline.records.ladders.continuity.rule}

## Evidence limitations

- ${m.provenance_debt} historical migration-to-doctrine causal ${m.provenance_debt === 1 ? 'link remains' : 'links remain'} unresolved provenance debt; their SQL facts and Git blob identities are still inventoried.
- ${purposeCount} migration ${purposeCount === 1 ? 'purpose has' : 'purposes have'} corroborated semantic evidence; no inference is promoted to confirmed causality.
- PR #4 repair statements rely on repository audit evidence and commit \`8ba4111\`; no local Supabase integration run is claimed.
- Conversation-as-Graph remains incubating. Subscription/Interest remains a standing inquiry.
- This dashboard is a projection, never a source of doctrine.

## Validation issues

${errors.length ? errors.map((e) => `- [${e.code}] ${e.message}${e.ref ? ` (\`${e.ref}\`)` : ''}`).join('\n') : '- None.'}

## Authoritative records

- [Migration inventory base](../mem/migrations/inventory.json)
- [Migration inventory continuation — 2026-09-14](../mem/migrations/inventory-continuation-2026-09-14.json)
- [Standing inquiry ledger](../mem/doctrine/contradiction-ledger.json)
- [Baseline cohesion record](../mem/changes/ACR-2026-0001-baseline.json)
- [Critical finding dispositions](../mem/changes/critical-findings.json)
- [Architectural audit](atlas-git-cohesion-audit.md)
`
}

function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'))
}

export function loadBaseline(rootDir) {
  return {
    rootDir,
    inventory: loadMigrationInventory(rootDir),
    contradictions: readJson(join(rootDir, 'mem/doctrine/contradiction-ledger.json')),
    findings: readJson(join(rootDir, 'mem/changes/critical-findings.json')),
    records: readJson(join(rootDir, 'mem/changes/ACR-2026-0001-baseline.json')),
  }
}

const modulePath = fileURLToPath(import.meta.url)
if (resolve(process.argv[1] ?? '') === modulePath) {
  const rootDir = resolve(dirname(modulePath), '..', '..')
  const baseline = loadBaseline(rootDir)
  const result = validateBaseline(baseline)
  if (!result.ok) {
    process.stderr.write('Refusing to render an invalid cohesion baseline.\n')
    process.exitCode = 1
  } else {
    writeFileSync(
      join(rootDir, 'docs/cohesion-baseline-dashboard.md'),
      renderDashboard(result, baseline),
    )
  }
}
