# Stewarded Contribution and Rights Boundary Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Establish an append-only proprietary rights boundary that lets Home Trades Company Pty Ltd authorise bounded AI learning without assigning Atlas or silently surrendering its commercial livelihood.

**Architecture:** A root proprietary notice and ratified Policy-layer doctrine state the human-readable boundary. A non-operative collaboration rider supplies the negotiation mechanism, while a machine-readable rights record and pure validator enforce licensor identity, private package metadata, artifact presence, indexing, absence of public grants, and platform-contract non-supersession.

**Tech Stack:** Markdown, JSON, Node.js ES modules, Vitest 4, GitHub Actions.

**Spec:** `docs/superpowers/specs/2026-08-18-stewarded-contribution-rights-boundary-design.md`

## Global Constraints

- Licensor is exactly `Home Trades Company Pty Ltd`.
- Compressed rule is exactly `Contribute the learning. Retain the livelihood.`
- Preserve `Price is not permission. Access is not ownership. Contribution is not assignment.`
- The repository remains proprietary, private, and not open source.
- No repository file claims to retroactively supersede accepted platform contracts.
- The collaboration rider has no effect until executed by authorised representatives.
- Do not copy third-party licence text or screenshots into the repository.
- Record the founder-originated royalty-free counterexample neutrally; do not record an adjudicated theft or infringement finding.
- Copyright protects original expression and compilation, not abstract ideas, facts, methods, or independently created work.
- Keep Atlas and HomeFlow separate and preserve every existing release-boundary field.
- Add commits after the baseline; do not amend, squash, rebase, force-push, merge PR #7, or create the baseline tag.
- No dependency, schema, migration, route, cloud resource, account-setting, opt-in, opt-out, or external legal notice is created by this work.

---

### Task 1: Specify the executable rights boundary — RED

**Files:**
- Create: `src/modules/cohesion/__tests__/rights-boundary.test.ts`

**Interfaces:**
- Consumes: future `validateRightsBoundary({ rootDir, packageJson, rights })`
- Produces: behavioral contract for `RightsValidationResult = { ok: boolean, errors: ValidationIssue[], metrics: { rights_boundary_valid: 0 | 1, rights_artifacts_present: number } }`

- [ ] **Step 1: Write the failing test file**

Create fixtures that write real temporary files and call the real validator:

```ts
import { describe, expect, it } from 'vitest'
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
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
  mkdirSync(join(rootDir, 'mem'), { recursive: true })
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
        artifacts: ARTIFACTS,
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

  it('rejects a missing required artifact', () => {
    const input = fixture()
    input.rights.record.artifacts.license_notice = 'MISSING-LICENSE.md'
    const result = validateRightsBoundary(input)
    expect(result.errors.map((error) => error.code)).toContain(
      'rights.artifact_path',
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
```

The mutations caught are: replacing the licensor, granting public rights,
pretending to override platform terms, activating an unsigned rider, making
the package publishable, changing it to an open-source licence, removing a
required artifact, or dropping the doctrine/provenance navigation.

- [ ] **Step 2: Commit the test before production code**

Commit message:

```text
test: define stewarded contribution rights boundary
```

- [ ] **Step 3: Run the focused check and observe RED**

Run through the PR workflow:

```bash
bun run test:cohesion
```

Expected: FAIL because `validateRightsBoundary` is not exported from
`scripts/cohesion/validate.mjs`. Confirm this is the failure reason before
continuing.

---

### Task 2: Enforce the rights boundary — GREEN

**Files:**
- Modify: `scripts/cohesion/validate.mjs`
- Test: `src/modules/cohesion/__tests__/rights-boundary.test.ts`

**Interfaces:**
- Produces: `validateRightsBoundary({ rootDir, packageJson, rights }): RightsValidationResult`
- Produces: repository CLI result merging baseline and rights errors/metrics
- Consumes: `mem/changes/ACR-2026-0002-stewarded-contribution.json` and `package.json`

- [ ] **Step 1: Add exact boundary constants**

```js
const RIGHTS_SCHEMA = 'atlas-rights-boundary-record/v1'
const RIGHTS_LICENSOR = 'Home Trades Company Pty Ltd'
const REQUIRED_RIGHTS_ARTIFACTS = {
  license_notice: 'LICENSE.md',
  readme: 'README.md',
  doctrine: 'mem/doctrine/stewarded-contribution.md',
  collaboration_rider: 'docs/legal/AI-COLLABORATION-RIDER.md',
  provenance_record:
    'mem/changes/ACR-2026-0002-stewarded-contribution.json',
}
```

- [ ] **Step 2: Implement the pure validator**

`validateRightsBoundary` must:

- emit `schema.rights` unless the schema is exact;
- emit `rights.licensor` unless the licensor is exact;
- emit `rights.package_not_private` unless `private === true`;
- emit `rights.package_license` unless `license === 'UNLICENSED'`;
- emit `rights.public_grant` unless `public_rights_granted === false`;
- emit `rights.platform_contract_supersession` unless
  `existing_platform_contracts_superseded === false`;
- emit `rights.rider_status` unless the rider is
  `draft_unsigned_no_effect`;
- emit `rights.authority_boundary` unless status is `approved_policy` and
  authority begins on `human_merge`;
- emit `rights.artifact_path` for any altered required path;
- emit `rights.artifact_missing` for any missing expected file;
- emit `rights.unindexed_ref` when either declared mem reference is absent from
  `mem/index.md`;
- return only deterministic errors and artifact counts.

Use the existing `issue()` helper and real filesystem reads. Do not inspect
exact legal prose.

- [ ] **Step 3: Merge rights validation into CLI execution**

Read `package.json` and the rights record, run both validators, and produce:

```js
const result = {
  ok: baselineResult.ok && rightsResult.ok,
  errors: [...baselineResult.errors, ...rightsResult.errors],
  metrics: { ...baselineResult.metrics, ...rightsResult.metrics },
}
```

Keep `validateBaseline()` unchanged for existing callers.

- [ ] **Step 4: Run the focused check and observe GREEN**

```bash
bun run test:cohesion
```

Expected: the new fixture tests pass. Repository CLI validation may still fail
with missing real rights artifacts until Tasks 3 and 4 land; that failure is
expected and must name the new rights codes.

- [ ] **Step 5: Commit**

```text
feat: enforce proprietary rights boundary
```

---

### Task 3: Author the proprietary and collaboration instruments

**Files:**
- Create: `LICENSE.md`
- Create: `mem/doctrine/stewarded-contribution.md`
- Create: `docs/legal/AI-COLLABORATION-RIDER.md`
- Create: `mem/changes/ACR-2026-0002-stewarded-contribution.json`

**Interfaces:**
- Produces: the five artifact paths declared by `REQUIRED_RIGHTS_ARTIFACTS`
- Produces: `atlas-rights-boundary-record/v1`
- Consumes: approved design and Home Trades Company Pty Ltd as licensor

- [ ] **Step 1: Author `LICENSE.md`**

Use the title `Atlas Proprietary Source and Knowledge Notice`. State:

- copyright 2026 Home Trades Company Pty Ltd;
- all rights reserved, with no implied grant through access, price, payment,
  feedback, contribution, hosting, or disclosure;
- protected materials cover original code, documents, doctrine expression,
  compilations, selection/arrangement, diagrams, and confidential know-how;
- abstract ideas, facts, methods, and independently created work are not claimed
  beyond applicable law;
- restricted acts and explicit AI-use categories from the design;
- third-party materials retain their own licences;
- separately accepted contracts control valid conflicts;
- no warranty; counsel review required before external reliance.

- [ ] **Step 2: Author C19 doctrine**

`mem/doctrine/stewarded-contribution.md` must include:

- status and authority-on-merge;
- both approved compressed rules;
- twelve independent rights axes;
- a permission-receipt shape naming corpus, purpose, model/recipient, rights,
  exclusions, consideration, duration, retention/deletion, provenance, and
  signatories;
- a no-silent-contribution rule;
- economic continuity and service-credit rule;
- platform-contract caveat;
- Five-Gate result and copyright/ideas limitation;
- rollback through prospective supersession, never erasure.

- [ ] **Step 3: Author the unsigned rider**

`docs/legal/AI-COLLABORATION-RIDER.md` must visibly begin with:

```text
DRAFT — NO EFFECT UNTIL SIGNED BY AUTHORISED REPRESENTATIVES
```

Its schedule defaults every grant field to `Not agreed — no grant`. Include
ownership, limited grant, use restrictions, provider-model independence,
confidentiality/security, provenance/audit, incident response, retention,
deletion, consideration, attribution, termination, no partnership, Queensland
governing law, and signature blocks.

- [ ] **Step 4: Author the machine-readable change record**

Use this controlling shape:

```json
{
  "schema": "atlas-rights-boundary-record/v1",
  "record": {
    "id": "ACR-2026-0002",
    "type": "stewarded_contribution_rights_boundary",
    "licensor": "Home Trades Company Pty Ltd",
    "status": "approved_policy",
    "authority_begins_on": "human_merge",
    "public_rights_granted": false,
    "existing_platform_contracts_superseded": false,
    "rider_status": "draft_unsigned_no_effect",
    "doctrine_ref": "mem://doctrine/stewarded-contribution",
    "provenance_ref": "mem://changes/ACR-2026-0002-stewarded-contribution",
    "artifacts": {
      "license_notice": "LICENSE.md",
      "readme": "README.md",
      "doctrine": "mem/doctrine/stewarded-contribution.md",
      "collaboration_rider": "docs/legal/AI-COLLABORATION-RIDER.md",
      "provenance_record": "mem/changes/ACR-2026-0002-stewarded-contribution.json"
    }
  }
}
```

Extend the record with the approved principles, rights axes, Five-Gate
outcomes, founder credit, neutral external observation, limitations, no
third-party artefact inclusion, and `supersedes: []`. Do not alter the
controlling fields.

- [ ] **Step 5: Commit**

```text
docs: establish stewarded contribution instruments
```

---

### Task 4: Connect metadata, navigation, and CI

**Files:**
- Modify: `package.json`
- Modify: `README.md`
- Modify: `mem/index.md`
- Modify: `.github/workflows/cohesion-baseline.yml`

**Interfaces:**
- Supplies: `packageJson.private === true`
- Supplies: `packageJson.license === 'UNLICENSED'`
- Supplies: both mem references required by the rights validator

- [ ] **Step 1: Harden package metadata**

Insert immediately after `"private": true`:

```json
"license": "UNLICENSED",
```

- [ ] **Step 2: Replace README licence section**

State that Atlas is proprietary, owned and licensed by Home Trades Company Pty
Ltd, not open source, and governed by `LICENSE.md`. Link C19 and the unsigned
rider. Explain in one sentence that repository text does not retroactively
replace accepted platform terms.

- [ ] **Step 3: Index C19 and ACR-2026-0002**

Add a bold Core summary for C19 and append navigation links for:

```text
mem://doctrine/stewarded-contribution
mem://changes/ACR-2026-0002-stewarded-contribution
```

Do not edit prior doctrine wording or baseline records.

- [ ] **Step 4: Extend workflow path coverage**

Add:

```yaml
      - 'LICENSE.md'
      - 'README.md'
      - 'docs/legal/**'
      - 'mem/index.md'
      - 'mem/doctrine/stewarded-contribution.md'
```

`mem/changes/**`, `package.json`, validator, and cohesion tests are already
covered.

- [ ] **Step 5: Run repository validation**

```bash
bun run test:cohesion
bun run cohesion:validate
bun run cohesion:dashboard
git diff --exit-code -- docs/cohesion-baseline-dashboard.md
```

Expected: all exit zero and the dashboard remains deterministic.

- [ ] **Step 6: Commit**

```text
chore: wire stewarded contribution boundary
```

---

### Task 5: Verify and amend PR #7 without merging

**Files:**
- Modify remotely: PR #7 description

**Interfaces:**
- Consumes: final PR head SHA and GitHub Actions results
- Produces: review-ready draft PR with preserved merge method

- [ ] **Step 1: Run full available verification**

```bash
bun run test
bun run build
bun run lint
```

Record actual outcomes. Preserve inherited lint debt separately; do not report
it as caused by this amendment without evidence.

- [ ] **Step 2: Inspect final diff**

Confirm:

- no public/open-source grant;
- no copied third-party licence or screenshot;
- no unverified wrongdoing claim;
- no ownership claim over abstract ideas as such;
- no external contract is declared superseded;
- the rider is non-operative until signed;
- no HomeFlow, database, runtime, cloud, or account-setting change;
- prior commits remain intact.

- [ ] **Step 3: Append PR description**

Add a `Post-baseline amendment: stewarded contribution` section summarising C19,
the proprietary notice, unsigned rider, ACR-2026-0002, metadata, and tests.
Retain the original merge-commit-only instructions and baseline-tag plan.

- [ ] **Step 4: Confirm PR state**

Verify PR #7 remains open, draft, mergeable, and unmerged. Do not mark ready,
merge, or tag.

- [ ] **Step 5: Handoff**

Report commit SHAs, checks, any inherited failures, the counsel-review
limitation, and the PR URL.
