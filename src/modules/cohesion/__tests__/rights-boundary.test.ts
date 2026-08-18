import { describe, expect, it } from 'vitest'
import {
  mkdtempSync,
  mkdirSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

import { validateRightsBoundary } from '../../../../scripts/cohesion/validate.mjs'

const ARTIFACTS = {
  license_notice: 'LICENSE.md',
  readme: 'README.md',
  doctrine: 'mem/doctrine/stewarded-contribution.md',
  collaboration_rider: 'docs/legal/AI-COLLABORATION-RIDER.md',
  provenance_record:
    'mem/changes/ACR-2026-0002-stewarded-contribution.json',
}

function fixture() {
  const rootDir = mkdtempSync(join(tmpdir(), 'atlas-rights-'))
  for (const path of Object.values(ARTIFACTS)) {
    const absolute = join(rootDir, path)
    mkdirSync(dirname(absolute), { recursive: true })
    writeFileSync(absolute, `${path}\n`)
  }

  writeFileSync(
    join(rootDir, 'mem', 'index.md'),
    [
      'mem://doctrine/stewarded-contribution',
      'mem://changes/ACR-2026-0002-stewarded-contribution',
    ].join('\n'),
  )

  return {
    rootDir,
    packageJson: { private: true, license: 'UNLICENSED' },
    rights: {
      schema: 'atlas-rights-boundary-record/v1',
      record: {
        id: 'ACR-2026-0002',
        licensor: 'Home Trades Company Pty Ltd',
        status: 'approved_policy',
        authority_begins_on: 'human_merge',
        public_rights_granted: false,
        existing_platform_contracts_superseded: false,
        rider_status: 'draft_unsigned_no_effect',
        doctrine_ref: 'mem://doctrine/stewarded-contribution',
        provenance_ref:
          'mem://changes/ACR-2026-0002-stewarded-contribution',
        artifacts: { ...ARTIFACTS },
      },
    },
  }
}

describe('validateRightsBoundary', () => {
  it('accepts an explicit proprietary stewarded-contribution boundary', () => {
    const result = validateRightsBoundary(fixture())

    expect(result).toEqual({
      ok: true,
      errors: [],
      metrics: { rights_boundary_valid: 1, rights_artifacts_present: 5 },
    })
  })

  it.each([
    ['licensor', 'Another Entity', 'rights.licensor'],
    ['public_rights_granted', true, 'rights.public_grant'],
    [
      'existing_platform_contracts_superseded',
      true,
      'rights.platform_contract_supersession',
    ],
    ['rider_status', 'operative', 'rights.rider_status'],
  ])('rejects invalid %s', (field, value, code) => {
    const input = fixture()
    const record = input.rights.record as Record<string, unknown>
    record[field] = value

    const result = validateRightsBoundary(input)

    expect(result.errors.map((error) => error.code)).toContain(code)
  })

  it.each([
    ['private', false, 'rights.package_not_private'],
    ['license', 'MIT', 'rights.package_license'],
  ])('rejects invalid package %s metadata', (field, value, code) => {
    const input = fixture()
    const packageJson = input.packageJson as Record<string, unknown>
    packageJson[field] = value

    const result = validateRightsBoundary(input)

    expect(result.errors.map((error) => error.code)).toContain(code)
  })

  it('rejects an altered required artifact path', () => {
    const input = fixture()
    input.rights.record.artifacts.license_notice = 'MISSING-LICENSE.md'

    const result = validateRightsBoundary(input)

    expect(result.errors.map((error) => error.code)).toContain(
      'rights.artifact_path',
    )
  })

  it('rejects a missing required artifact', () => {
    const input = fixture()
    unlinkSync(join(input.rootDir, ARTIFACTS.license_notice))

    const result = validateRightsBoundary(input)

    expect(result.errors.map((error) => error.code)).toContain(
      'rights.artifact_missing',
    )
  })

  it('rejects unindexed doctrine and provenance references', () => {
    const input = fixture()
    writeFileSync(join(input.rootDir, 'mem', 'index.md'), '# Project Memory\n')

    const result = validateRightsBoundary(input)

    expect(result.errors.map((error) => error.code)).toContain(
      'rights.unindexed_ref',
    )
  })
})
