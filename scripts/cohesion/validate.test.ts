import { describe, expect, it } from 'vitest'
import { createHash } from 'node:crypto'
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { validateBaseline } from './validate.mjs'

function fixtureRoot(migrations: string[]) {
  const rootDir = mkdtempSync(join(tmpdir(), 'atlas-cohesion-'))
  const migrationDir = join(rootDir, 'supabase', 'migrations')
  mkdirSync(migrationDir, { recursive: true })
  for (const name of migrations) {
    writeFileSync(join(migrationDir, name), '-- fixture\n')
  }
  return rootDir
}

function gitBlobSha(content: string) {
  const bytes = Buffer.from(content)
  return createHash('sha1')
    .update(`blob ${bytes.length}\0`)
    .update(bytes)
    .digest('hex')
}

function baseline(overrides: Record<string, unknown> = {}) {
  return {
    inventory: {
      schema: 'atlas-migration-inventory/v1',
      entries: [],
    },
    contradictions: {
      schema: 'atlas-contradiction-ledger/v1',
      entries: [],
    },
    findings: {
      schema: 'atlas-critical-findings/v1',
      entries: [],
    },
    records: {
      schema: 'atlas-cohesion-record/v1',
      records: [],
      release_boundary: {
        atlas_homeflow_separate: true,
        sync_enabled: false,
        operational_gateway_token_present: false,
        approved_knowledge_claims: 0,
        hello_world_declared: false,
      },
    },
    ...overrides,
  }
}

describe('validateBaseline migration coverage', () => {
  it('fails when a live migration is not inventoried', () => {
    const rootDir = fixtureRoot(['20260817000000_missing.sql'])
    const result = validateBaseline({ rootDir, ...baseline() })

    expect(result.ok).toBe(false)
    expect(result.errors.map((error) => error.code)).toContain(
      'migration.uninventoried',
    )
    expect(result.metrics.uninventoried_migrations).toBe(1)
  })

  it('fails when an inventory path is not present in the live corpus', () => {
    const rootDir = fixtureRoot([])
    const inventory = {
      schema: 'atlas-migration-inventory/v1',
      entries: [
        {
          id: 'MIG-0001',
          path: 'supabase/migrations/20260817000000_absent.sql',
          git_blob_sha: 'a'.repeat(40),
          timestamp: '2026-08-17T00:00:00Z',
          purpose: 'fixture',
          objects: [],
          doctrine_refs: [],
          record_refs: [],
          contradiction_refs: [],
          evidence_standing: 'unresolved',
          evidence: ['fixture'],
          absence_kind: 'not_locatable',
          open_debt: true,
        },
      ],
    }
    const result = validateBaseline({ rootDir, ...baseline({ inventory }) })

    expect(result.errors.map((error) => error.code)).toContain(
      'migration.orphaned_inventory_entry',
    )
  })

  it('fails when a recorded blob identity does not match live content', () => {
    const name = '20260817000000_changed.sql'
    const path = `supabase/migrations/${name}`
    const rootDir = fixtureRoot([name])
    const inventory = {
      schema: 'atlas-migration-inventory/v1',
      entries: [{
        id: 'MIG-0001',
        path,
        git_blob_sha: 'a'.repeat(40),
        evidence_standing: 'confirmed',
        open_debt: false,
      }],
    }

    const result = validateBaseline({ rootDir, ...baseline({ inventory }) })

    expect(result.errors.map((error) => error.code)).toContain(
      'migration.git_blob_sha_mismatch',
    )
  })

  it('accepts the exact Git blob identity of live migration content', () => {
    const name = '20260817000000_exact.sql'
    const path = `supabase/migrations/${name}`
    const rootDir = fixtureRoot([name])
    const inventory = {
      schema: 'atlas-migration-inventory/v1',
      entries: [{
        id: 'MIG-0001',
        path,
        git_blob_sha: gitBlobSha('-- fixture\n'),
        evidence_standing: 'confirmed',
        open_debt: false,
      }],
    }

    const result = validateBaseline({ rootDir, ...baseline({ inventory }) })

    expect(result.errors.map((error) => error.code)).not.toContain(
      'migration.git_blob_sha_mismatch',
    )
    expect(result.ok).toBe(true)
  })

  it('fails duplicate stable IDs', () => {
    const rootDir = fixtureRoot([])
    const contradictions = {
      schema: 'atlas-contradiction-ledger/v1',
      entries: [
        { id: 'CON-001', status: 'standing_inquiry' },
        { id: 'CON-001', status: 'standing_inquiry' },
      ],
    }
    const result = validateBaseline({
      rootDir,
      ...baseline({ contradictions }),
    })

    expect(result.errors.map((error) => error.code)).toContain('id.duplicate')
  })
})

describe('validateBaseline constitutional boundaries', () => {
  it('does not count governed standing inquiries as debt', () => {
    const rootDir = fixtureRoot([])
    const contradictions = {
      schema: 'atlas-contradiction-ledger/v1',
      entries: [
        {
          id: 'CON-001',
          title: 'Standing inquiry',
          status: 'governed_unresolved',
          evidence_standing: 'confirmed',
          affected_refs: ['mem://doctrine/open-contradictions'],
          boundary: { permitted: ['observe'], prohibited: ['assume'] },
          owner: 'Steward',
          next_regeneration_test: 'Test against new evidence.',
          history: [],
        },
      ],
    }
    const result = validateBaseline({
      rootDir,
      ...baseline({ contradictions }),
    })

    expect(result.errors.map((error) => error.code)).not.toContain(
      'contradiction.standing_inquiry_as_debt',
    )
    expect(result.metrics.governed_unresolved).toBe(1)
    expect(result.metrics.provenance_debt).toBe(0)
  })

  it.each([
    ['sync_enabled', { sync_enabled: true }, 'release.sync_enabled'],
    [
      'operational token',
      { operational_gateway_token_present: true },
      'release.operational_token',
    ],
    [
      'approved claims',
      { approved_knowledge_claims: 1 },
      'release.approved_claims',
    ],
    [
      'Hello World',
      { hello_world_declared: true },
      'release.hello_world',
    ],
  ])('fails the %s release-boundary violation', (_name, boundary, code) => {
    const rootDir = fixtureRoot([])
    const records = baseline().records as {
      schema: string
      records: unknown[]
      release_boundary: Record<string, unknown>
    }
    const result = validateBaseline({
      rootDir,
      ...baseline({
        records: {
          ...records,
          release_boundary: { ...records.release_boundary, ...boundary },
        },
      }),
    })

    expect(result.errors.map((error) => error.code)).toContain(code)
  })

  it.each([
    ['sync_enabled', undefined, 'release.sync_enabled'],
    ['sync_enabled', null, 'release.sync_enabled'],
    ['operational_gateway_token_present', undefined, 'release.operational_token'],
    ['operational_gateway_token_present', null, 'release.operational_token'],
    ['approved_knowledge_claims', undefined, 'release.approved_claims'],
    ['approved_knowledge_claims', null, 'release.approved_claims'],
    ['hello_world_declared', undefined, 'release.hello_world'],
    ['hello_world_declared', null, 'release.hello_world'],
  ] as const)('fails when %s is %s', (field, value, code) => {
    const rootDir = fixtureRoot([])
    const records = baseline().records as {
      schema: string
      records: unknown[]
      release_boundary: Record<string, unknown>
    }
    const releaseBoundary = { ...records.release_boundary }
    if (value === undefined) delete releaseBoundary[field]
    else releaseBoundary[field] = value

    const result = validateBaseline({
      rootDir,
      ...baseline({
        records: { ...records, release_boundary: releaseBoundary },
      }),
    })

    expect(result.errors.map((error) => error.code)).toContain(code)
  })

  it('fails promotion of Conversation-as-Graph', () => {
    const rootDir = fixtureRoot([])
    const records = {
      ...baseline().records,
      conversation_as_graph: {
        status: 'ratified',
        implemented_primitive: true,
      },
    }
    const result = validateBaseline({ rootDir, ...baseline({ records }) })

    expect(result.errors.map((error) => error.code)).toContain(
      'incubation.conversation_as_graph_promoted',
    )
  })
})
