# Stewarded Contribution and Rights Boundary Design

**Status:** Approved by the founder on 18 August 2026  
**Licensor and steward:** Home Trades Company Pty Ltd  
**Target:** PR #7, branch `copilot/audit-atlas-git-cohesion-layer`  
**Standing:** Post-baseline constitutional amendment; acceptance begins on human merge  
**Compressed rule:** **Contribute the learning. Retain the livelihood.**

## 1. Purpose

Atlas currently says only `Proprietary` in its README. That preserves the
default copyright position but does not make the project's collaboration,
commercialisation, AI-use, provenance, or contribution boundaries legible.

This change establishes one coherent rights boundary:

- Home Trades Company Pty Ltd retains ownership of Atlas source, documentation,
  doctrine, named seeds, and other original project materials;
- disclosure, access, payment, hosting, or collaboration does not itself grant
  ownership or an unrestricted licence;
- AI learning may be authorised deliberately without assigning the project or
  surrendering its commercial livelihood;
- every grant is explicit, scoped, recorded, and interpreted separately from
  unrelated rights;
- existing platform contracts remain legally distinct and are not purported to
  be rewritten retroactively by repository text.

This is an interim proprietary boundary and negotiation scaffold. It must be
reviewed by qualified Australian counsel before external reliance, public
distribution, or execution as a negotiated agreement.

## 2. Decision

Use a **proprietary reservation plus stewarded-contribution rider**.

The repository will not become open source or source-available in PR #7. It
will preserve an intentional path to later licences without granting those
rights now.

### Alternatives considered

1. **Bare all-rights-reserved notice.** Fast, but too thin: it says what others
   cannot assume without defining how fair AI collaboration can occur.
2. **Proprietary reservation plus stewarded-contribution rider.** Chosen. It
   retains the asset while allowing explicit learning grants with separate
   scope, economics, provenance, and termination terms.
3. **Source-available or dual licensing now.** Rejected for this stage. It would
   grant material third-party rights before Atlas has a settled distribution
   model or counsel-reviewed commercial boundary.

## 3. Repository architecture

### 3.1 Root rights notice

Create `LICENSE.md` as the **Atlas Proprietary Source and Knowledge Notice**.
It will:

- identify Home Trades Company Pty Ltd as copyright holder and licensor;
- reserve all rights not expressly granted in a separate written agreement;
- state that possession, access, payment, review, feedback, or contribution is
  not an assignment or implied licence;
- prohibit unapproved copying, modification, integration, redistribution,
  sublicensing, commercialisation, public hosting, competitive replication,
  and reverse engineering except where applicable law makes a restriction
  non-waivable;
- require an explicit written grant for model training, fine-tuning,
  evaluation, benchmarking, embedding, distillation, retrieval-corpus or
  dataset inclusion, and synthetic-data derivation;
- preserve third-party components under their own licences;
- disclaim warranties and identify the notice as counsel-review required;
- state that existing signed or accepted platform agreements control where
  they validly conflict with the repository notice.

The notice grants no new public licence. It is deliberately not labelled an
open-source licence.

### 3.2 Constitutional doctrine

Create `mem/doctrine/stewarded-contribution.md` and index it in `mem/index.md`.
Its controlling principles are:

> Contribute the learning. Retain the livelihood.

> Price is not permission. Access is not ownership. Contribution is not
> assignment. Royalty-free describes price, not freedom.

The doctrine separates these rights instead of collapsing them:

1. ownership;
2. access and inspection;
3. internal use;
4. copying;
5. modification and derivative work;
6. integration;
7. redistribution and sublicensing;
8. commercialisation;
9. AI training, evaluation, benchmarking, embedding, distillation, and
   dataset use;
10. attribution and provenance;
11. confidentiality and privacy;
12. duration, withdrawal, deletion, and post-termination survival.

Permission on one axis never silently supplies permission on another.

### 3.3 AI collaboration rider

Create `docs/legal/AI-COLLABORATION-RIDER.md` as a negotiation template, clearly
marked **DRAFT — NO EFFECT UNTIL SIGNED**.

It provides a schedule for a counterparty and Home Trades Company Pty Ltd to
agree on:

- designated contribution corpus and exclusions;
- authorised models, purposes, recipients, subprocessors, and environments;
- retained ownership and absence of assignment;
- restrictions against product replication, source disclosure, model
  extraction, re-identification, and unrelated competitive use;
- security, confidentiality, provenance, audit, incident, retention, deletion,
  and termination obligations;
- attribution or contribution acknowledgement where technically and
  commercially appropriate;
- separately negotiated consideration, with service credits alone not treated
  as sufficient consideration unless the licensor expressly accepts them;
- no retroactive grant and no expansion through product feedback clauses;
- precedence of a countersigned schedule over the draft template.

The rider is not represented as accepted by OpenAI, Lovable, GitHub, or any
other provider merely because it exists in this repository.

### 3.4 Provenance record

Create `mem/changes/ACR-2026-0002-stewarded-contribution.json` as an append-only
record of:

- the founder's decision;
- the selected corporate licensor;
- the approved compressed rules;
- the rights boundary and its limitations;
- the Five-Gate evaluation;
- the external observational trigger.

The founder-originated trigger is recorded neutrally: a software product was
presented as royalty-free while its separate licence restricted copying,
modification, integration, transfer, and reverse engineering. The record gives
the founder credit for identifying the example but does not copy third-party
licence text, commit screenshots, or allege adjudicated infringement.

Any allegation that another product copied Atlas remains `suspicion` unless
supported and promoted through Atlas's existing epistemic standings. Similarity
evidence belongs in a separately controlled evidence process, not in the
licence.

### 3.5 Metadata and navigation

- Replace README's one-word licence section with the proprietary status,
  licensor, links to the root notice and doctrine, and the platform-contract
  caveat.
- Add `"license": "UNLICENSED"` while preserving `"private": true` in
  `package.json`.
- Extend the cohesion workflow paths to cover the root notice and legal rider.
- Append the new doctrine and change record to `mem/index.md`; do not rewrite
  previous doctrine or baseline evidence.

## 4. Machine-enforced boundary

Extend the existing pure cohesion validator with a rights-boundary input and
deterministic errors. The repository fails validation when:

- `LICENSE.md` is absent;
- the declared licensor is not exactly `Home Trades Company Pty Ltd`;
- the rights record does not use its declared schema;
- the package is not private or does not declare `UNLICENSED`;
- the README, doctrine, rider, or provenance record is absent from the expected
  path;
- the doctrine or provenance record is not indexed;
- the record silently claims to supersede existing platform contracts;
- the rider is not marked unsigned and non-operative;
- the record grants public/open-source rights without a later explicit human
  amendment.

Tests exercise validator behaviour against real temporary files. They do not
assert exact prose or merely search source code.

## 5. Five-Gate Gauntlet

### Removability

Removing the principle collapses payment, access, contribution, AI learning,
ownership, and commercialisation into one ambiguous permission. Atlas could no
longer explain how to contribute knowledge without surrendering livelihood.

### Regeneration

The principle regenerates from ordinary licensing practice: rights are
separable, and a grant is limited by its scope. The founder's royalty-free
counterexample independently exposes the same distinction.

### Independent Rediscovery

GitHub and npm both distinguish repository access or publication controls from
the licence governing use. AI providers separately distinguish content
ownership, service processing, and model-training controls. The boundary is
not dependent on Atlas terminology.

### Universality

The rule applies to human collaborators, contractors, customers, model
providers, hosting providers, evaluators, investors, and future licensees. It
does not create a special exception based on institutional size.

### Irreducible Responsibility

Home Trades Company Pty Ltd must decide what is shared, for what purpose, with
which rights, under what safeguards, and for what consideration. A platform or
agent cannot silently make that economic and custodial decision for the
company.

**Result:** survives all five gates as Policy-layer doctrine. It does not claim
that copyright monopolises abstract ideas, facts, methods, or independently
created work.

## 6. Platform-contract boundary

The repository notice has three jobs: declare ownership, prevent implied
repository permissions, and define the company's policy for future grants. It
cannot by itself revoke rights already granted through enforceable provider
terms.

Current official materials illustrate why the distinction is required:

- GitHub explains that default copyright applies without a licence, while its
  Terms separately govern hosting, copying, public forking, and AI-feature use.
- OpenAI's individual Terms state that users retain Input ownership and own
  Output as between the parties, while also addressing service improvement and
  opt-out controls; business and API products exclude training by default
  unless the organisation opts in.
- Lovable's documentation separately addresses customer ownership and its
  plan-specific model-training settings.

These provider terms must be reviewed directly for the actual account, plan,
jurisdiction, and acceptance date before any demand, opt-in, opt-out, or legal
claim. PR #7 changes no external account setting and sends no legal notice.

## 7. Delivery and history

- Land on PR #7 because it remains open, draft, and unreviewed.
- Add the work after the verified baseline as new commits; do not amend,
  squash, rebase, or force-push prior history.
- Keep the baseline tag plan visible. The amendment is post-baseline in commit
  order even if the eventual merge commit contains both bodies of work.
- Update the PR description to identify the added post-baseline rights
  boundary and preserve the required merge-commit method.
- Do not merge PR #7 or create the baseline tag in this task.

## 8. Verification

Required before handoff:

1. observe the new rights tests fail before validator implementation;
2. make the minimal validator change and observe the focused suite pass;
3. run the repository cohesion validator and dashboard regeneration;
4. run the full test and build workflows through GitHub Actions;
5. inspect the final PR diff for accidental public grants, copied third-party
   licence text, unverified accusations, and contradictions with the platform
   caveat;
6. confirm PR #7 remains open, draft, mergeable, and configured for a merge
   commit.

Known inherited lint debt remains separately reported and is not rewritten as
caused by this amendment.

## 9. Rollback and supersession

Rollback is supersession, never erasure. A later counsel-reviewed licence may
replace the interim notice prospectively through a new append-only record. The
original decision, grant history, and accepted contracts remain preserved.

## 10. Authoritative references

- GitHub, “Licensing a repository”:
  <https://docs.github.com/articles/licensing-a-repository>
- GitHub Terms of Service:
  <https://docs.github.com/site-policy/github-terms/github-terms-of-service>
- npm `package.json` licence metadata:
  <https://docs.npmjs.com/cli/v11/configuring-npm/package-json/>
- OpenAI Terms of Use:
  <https://openai.com/policies/row-terms-of-use/>
- OpenAI enterprise privacy:
  <https://openai.com/enterprise-privacy/>
- Lovable model-training controls:
  <https://docs.lovable.dev/features/business/data-opt-out>
- Lovable Product Terms:
  <https://lovable.dev/product-terms>

These links are evidence of the design context, not legal advice or a claim
that one current term necessarily governs every historic submission.
