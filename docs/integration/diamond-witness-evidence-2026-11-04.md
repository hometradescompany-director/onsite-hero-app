# Diamond ↔ Witness: bounded evidence integration (draft)

Date: 2026-11-04; validation follow-up: 2026-11-14. Scope: Atlas source only. Related #185 and #212.

## Ownership
- Witness remains independently publishable and owns the append-only observation chain, signatures and verification. Do not import Diamond into Witness.
- Diamond may consume a **read-only projection** of a report obtained from `Recorder.verify()`. A report supplied by a browser/client is not trusted evidence until verified by a trusted process.
- Chain integrity and device attribution are not factual truth, external timestamp proof, human approval, skill activation, operational continuity or security clearance.
- No new ledger, authority, database table, network endpoint, permission, deployment or automatic security decision is introduced.

## Implemented in this PR
- Pure typed projection `src/modules/diamond/lib/witness-evidence.ts`.
- Refusal on empty chains, unsigned entries, integrity findings and inconsistent reports.
- 32 focused tests: report consistency checks and actual Witness verification followed by projection. Test-only fixtures use the existing `Recorder` and `MemoryStore`; production source and storage contracts are unchanged.
- The original connector session authored five tests without executing them. Subsequent CI and the local follow-up below supply separate execution evidence.

## Validation evidence

### Original PR head
- Head: `ce7b415718453b4b6fa2499f5482a5559baaa210`; base: `fbd6031dd4e03fd2bbc49d768f90ca68b8f214bd`.
- The [4 November full-suite CI job](https://github.com/hometradescompany-director/atlas/actions/runs/41818604630/job/126535703177) checked synthetic merge `0cfe13c85e53e601099fe0d5bd92be503ff47802`.
- That job ran `bun run ci` → `bun run typecheck && bun run test && bun run build`: typecheck passed, the original projection suite passed 5/5, and production build completed successfully.
- Full Vitest result at that revision: 248 files passed, one file skipped; 3,745 tests passed and 40 skipped. The skipped file was the authenticated live-security suite; these results are not complete live-security coverage.

### Local validation follow-up
- A disposable snapshot was fetched at the original head through the GitHub connection. All 31 retrieved source/config file blobs were checked against their Git SHAs before editing. This is the focused dependency closure, not the complete Atlas repository.
- Runtime: Bun 1.4.2, Node 24.22.1, Vitest 4.1.10, TypeScript 5.9.3. Runner dependencies are outside the repository; no repository dependency or lockfile was changed.
- Baseline: the original focused suite passed 5/5; the three existing Witness suites passed 19/19.
- Expanded `bunx vitest run src/modules/diamond/lib/__tests__/witness-evidence.test.ts`: 32/32 passed. The snapshot's `bun run test` passed all 51 tests across four files; this is not a full Atlas-suite result.
- Three temporary local mutations produced the expected assertion failures: bypassing cryptographic signature verification, bypassing safe-integer validation, and rejecting a healthy multi-entry chain. Original production files were restored and checked unchanged afterward.
- The unmodified `bun run typecheck` in this partial snapshot returned the same four pre-existing-context errors before and after the test expansion, all in `src/witness/__tests__/portability.test.ts`: missing `node:fs`, missing `node:path`, missing `process`, and the consequent implicit-any directory entry.
- Supplemental snapshot check `bun run typecheck --types vite/client,node` passed. This supplies the missing Node ambient context for the snapshot only; it neither changes repository configuration nor substitutes for the unmodified full-repository command.
- The current commit's full-repository CI result and exact head/merge SHAs must be recorded in the PR Validation section after the existing workflow completes. Do not carry forward the original head's green result as proof for a new commit.

## Focused trust-boundary review
- An independent automated reviewer found no Critical or Important blocker to this tests-only draft. This was a bounded source review; it was not a human approval or a complete security audit.
- The healthy positive exercises two real signed entries and checks the second entry's hash, both signature checks, the exact evidence-only output and unchanged ledger contents.
- Negative reports pass through real `Recorder.verify()` execution: edited payload, removed middle entry, invalid signature, unknown device and typed signature absence. Empty-recorder and frozen-report checks cover additional refusal and custody boundaries.
- `signaturesChecked` counts checks attempted, not signatures proven valid. A report with every signature checked is still unverified when a signature finding exists.
- The projection assumes a trusted, typed report. It does not authenticate its source, parse arbitrary runtime input, validate hash format or authenticate the report's timestamp. Malformed runtime `findings` can throw; a structurally plausible client summary is not trusted evidence.
- The verifier consults its store-supplied public-device map. Binding those keys and signer/recorded device IDs to authenticated devices and tenants, and establishing revocation, remain future verification obligations.
- A valid signed prefix can verify without establishing that no later suffix was lost. The missing-middle-entry test is not rollback detection; freshness/rollback proof requires a separately trusted checkpoint.
- Projection standing never substitutes for an approval, a permission decision or a security finding's remediation status.

## Follow-on proof gates

| Gate | Remaining evidence; separate from this validation slice |
| --- | --- |
| #185 continuity conformance | Run the seven existing matrix cases with existing retrieval/receipt semantics; distinguish simulated checks from actually observed model/tool selection and retrieval. Preserve corrections and typed absence. Witness is only an optional integrity envelope. |
| #212 audit follow-ups | The issue closed through merged #213, whose report/register describe a first-phase assessment at an older baseline. Reconcile the original stable-ID findings with current fixes and explicit follow-up evidence before claiming completion. Do not reopen #212 or infer remediation from closure. |
| Trusted runtime source | Establish trusted server-side verification before any caller consumes reports from browsers or clients. A comment/type is not source authentication. No runtime caller is added here. |
| Identity and tenant binding | Prove trusted key custody, agreement between recorded and signing identities, authenticated device/tenant attribution and cross-tenant isolation. Local test-generated identities do not establish deployed identity binding. |
| Freshness and revocation | Define and test current key/identity standing, expiry/freshness and revocation. A parseable `verifiedAt` does not establish them. |
| Tamper and rollback | Preserve tamper refusal and add checkpoint-backed suffix-loss/rollback tests before relying on completeness or recovery claims. |
| Diamond contracts and ownership | Reconcile the separate Diamond repository's existing evidence contracts before adding a runtime adapter; preserve proprietary boundaries and explicit ownership. |
| Runtime integration review | Obtain full repository checks and a separately scoped security review before considering runtime wiring. This PR's focused tests/review do not discharge the other gates. |

## Acceptance
- Tampering, broken links, unknown signatures, empty evidence and contradictory reports cannot be promoted to verified when supplied by the trusted verifier under the stated contract.
- No claim that passing verification proves continuity activation, authorisation, factual accuracy, freshness, completeness or AGI.
- Keep this PR draft. No runtime wiring, permission expansion, merge or deployment is included in this follow-up.
- No merge or deployment without separate approval.
