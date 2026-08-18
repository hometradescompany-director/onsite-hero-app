import { describe, expect, it } from 'vitest'

import { renderDashboard } from '../../../../scripts/cohesion/dashboard.mjs'

describe('cohesion dashboard', () => {
  it('renders a deterministic derived projection without closure pressure', () => {
    const result = {
      ok: true,
      errors: [],
      metrics: {
        live_migrations: 63,
        inventoried_migrations: 63,
        uninventoried_migrations: 0,
        orphaned_inventory_entries: 0,
        unclassified_contradictions: 0,
        uncovered_contradictions: 0,
        ungoverned_contradictions: 0,
        governed_unresolved: 7,
        provenance_debt: 3,
        corroborated_migration_purposes: 1,
        critical_findings: 13,
      },
    }
    const baseline = {
      contradictions: {
        entries: [{
          id: 'CON-001',
          title: 'Domain vs Console',
          status: 'standing_inquiry',
          next_regeneration_test: 'Run all five gates.',
        }],
      },
      records: {
        release_boundary: {
          atlas_homeflow_separate: true,
          sync_enabled: false,
          operational_gateway_token_present: false,
          approved_knowledge_claims: 0,
          hello_world_declared: false,
          rollback: 'disable or supersede; never drop',
        },
        ladders: {
          layered_progression: { value: 'Identity → Registry → Events → Relationships → Communication → Stewardship → Emergence' },
          learning_ladder: { value: 'Event → Relationship → Pattern → Knowledge → Intelligence → Wisdom' },
          continuity: { rule: 'Preserve relationships across events.' },
        },
      },
    }
    const first = renderDashboard(result, baseline)
    const second = renderDashboard(result, baseline)

    expect(first).toBe(second)
    expect(first).toContain('GENERATED DERIVED PROJECTION')
    expect(first).toContain('| Live migrations | 63 |')
    expect(first).toContain('| Governed unresolved inquiries | 7 |')
    expect(first).toContain('| Open provenance debt | 3 |')
    expect(first).toContain('| Corroborated migration purposes | 1 |')
    expect(first).toContain('3 historical migration-to-doctrine causal links remain')
    expect(first).toContain('1 migration purpose has corroborated semantic evidence')
    expect(first).toContain('does **not** claim that hidden')
    expect(first).toContain('No resolution quota or closure score applies.')

    const missingSync = {
      ...baseline,
      records: {
        ...baseline.records,
        release_boundary: {
          atlas_homeflow_separate: true,
          operational_gateway_token_present: false,
          approved_knowledge_claims: 0,
          hello_world_declared: false,
          rollback: 'disable or supersede; never drop',
        },
      },
    }
    const missingProjection = renderDashboard(
      { ...result, ok: false },
      missingSync,
    )
    expect(missingProjection).toContain(
      '| Live synchronisation | missing or invalid — VIOLATION |',
    )
  })
})
