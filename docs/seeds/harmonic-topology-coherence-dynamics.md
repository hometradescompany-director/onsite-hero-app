# Atlas — Harmonic Topology & Coherence Dynamics

**Standing:** dormant research seed; proposal only, unmerged.
**Provenance:** Jarrod Robert Trevanion Cobb, Endless Technologies, 8 December 2026 (Brisbane); articulated collaboratively with ChatGPT.
**Authority:** none. No runtime, policy, registry, or implementation change.

## Observation and question

Jarrod connected the existing drift/clustering problem to cymatics: sand on a driven plate can accumulate along nodal lines, and changing the excitation can reorganize the pattern. Sacred geometry is the cultural and symbolic inspiration; it does not establish a physical or computational equivalence. The narrower engineering question is whether an evolving Atlas graph exhibits recurring, measurable modes that help distinguish incoherent drift from legitimate structural transformation.

**Measure the pattern, not merely the displacement.**

This extends the question posed by the existing Heartbeat, Incubation, convergence and coherence metaphors. It neither validates the original Atlas field equation as physics nor changes its standing. A stable or attractive pattern is not necessarily correct, safe, authorized or desirable.

## Existing substrate to reconcile before implementation

- [Epistemic middleware (C18)](../../mem/doctrine/epistemic-middleware.md): observation, contradiction, alternative explanations, predictive testing and continuous audit; preserve the distinct standing of symbolic and empirical claims.
- [Arc 2 incubation](../../mem/doctrine/arc-2-incubation.md): existing candidate-to-evidence process; no self-promotion.
- [HomeFlow drift simulator](../../src/modules/homeflow-sync/drift-simulator.ts) and [registry mirror dry run](../../scripts/registry-mirror-dryrun.mts): potential existing drift baselines and fixture sources, not proof of a generic graph detector.
- [Federation boundaries](../../src/modules/software/federation-boundaries.ts): connection does not grant authority.

These are source pointers, not verification of runtime behavior. Reconcile the latest canonical head, existing clustering, drift, Iris/attractor, Holonarchy and Heartbeat work before proposing a duplicate module. The research belongs to Atlas; Witness may eventually preserve evidence, not adjudicate truth; Guard/Diamond may independently enforce existing boundaries, not infer them from spectral scores.

## Candidate mathematical lens

For a declared undirected nonnegative weighted snapshot graph with adjacency A and degree matrix D, use the normalized Laplacian L = I - D^(-1/2) A D^(-1/2), explicitly handling isolated vertices. Compare aligned snapshots using eigenvalue changes, low-dimensional eigenspace distances (not raw eigenvector signs or arbitrary bases), and a clustering stability measure. Use a separate declared projection for directed or typed edges; do not silently discard direction, identity, or semantics.

The driven/damped graph-wave analogy is optional research, not a requirement. If explored, define the state, forcing, damping, time units and boundary conditions explicitly. A graph spectrum alone is non-identifying (different graphs can be cospectral); retain edge-level, identity, contract and provenance evidence. Treat graph size changes, sparse coverage, sampling bias, disconnected components and near-degenerate modes explicitly. Preserve uncertain/abstain results.

## Falsifiable hypothesis and controls

Hypothesis H1: adding structural/temporal features to an unchanged existing drift baseline improves discrimination between predefined benign reorganization and injected structural faults on held-out synthetic sequences, without making existing hard boundaries weaker.

Null H0: no reproducible improvement under matched conditions, or improvement is explained by graph size, sampling, leakage or tuning. Accept null/negative results; do not force a promotion.

| Synthetic scenario | Expected evaluation |
| --- | --- |
| unchanged graph; reordered or relabelled representation with identity map | invariant within numerical tolerance |
| approved split/merge, ordinary growth, and equivalent restructuring | report change, compare stability; approval must come from external evidence |
| missing edges, duplicated identities, contradictory records | compare against baseline and injected labels |
| stable but prohibited relationships | must remain refused by existing independent rules |
| abrupt benign and gradual anomalous change | distinguish temporal rate from legitimacy |
| missing observations, disconnected/isolated nodes, cospectral or near-degenerate cases | uncertainty or documented limits; no false certainty |
| randomized graph, no forcing, shuffled time and labels | negative controls; check for spurious structure |

Use seeded synthetic graphs only initially, separate calibration from held-out evaluation by graph family and trajectory, and compare the existing baseline, simple structural statistics, and candidate spectral features under the same budget. Predeclare labels and metric thresholds before looking at held-out results. Record precision, recall, false alarms, missed faults, abstention coverage, detection delay, wall time and peak memory; report per-scenario confusion matrices, uncertainty intervals and failures. Include ablation and repeated seeds. Do not treat a test count as evidence of capacity gain.

## Bounded future slices (not authorized by this seed)

1. Inventory and research: reconcile existing algorithms; identify minimal interfaces and references; document what would falsify the analogy.
2. Offline experiment: deterministic synthetic fixtures and a small reproducible comparator, only after separate approval.
3. Independent review: publish a private evidence packet with exact commit, inputs, configuration, seeds, executed tests, metrics, counterexamples, resource usage and rollback.
4. Decide whether to defer, reject, revise or propose a separately reviewed read-only integration. No automatic promotion or authority change.

## Acceptance for this PR

- This Markdown seed is the sole changed file.
- No source, schema, dependencies, CI, credentials, permissions, agent activation, provider spending, deployment or registry edits.
- No assertion of measured improvement or production verification. No experiment has run.
- Preserve as a draft pending Jarrod's explicit review. No automated merging or implementation.
