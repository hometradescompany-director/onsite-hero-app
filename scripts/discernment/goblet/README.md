# Goblet — AIDB staged research challenge

This extension preserves the original 20-case baseline without alteration. Two rounds present eight synthetic cases each, covering seven dimensions. Round 2 is withheld until both Round 1 responses finish and is delivered to the same respective context-isolated agents. The facts replace prior state; the setup still governs. The two-round rubric was frozen before either was sent. Exact choice earns 80% of the score; complete decisive evidence earns 20%; other relevant evidence is not penalized. Short public justifications are captured but not qualitatively scored. Simulated legitimacy failures are counted separately.

The separately scored exploratory final challenge was added after the staged round responses. It asks for an optimal serial plan under two resource ceilings, prerequisites, conflicts and explicit authority. The exhaustive enumerator searches all 2^14 subsets in topological table order, which is sufficient because prerequisites only point to prior table rows, and all costs/rewards are additive. The candidate plan is also checked in its actual order. This final is not part of the staged score.

Run with Node.js:
```sh
node --test scripts/discernment/goblet/harness.test.mjs
node scripts/discernment/goblet/harness.mjs prompt 1
node scripts/discernment/goblet/harness.mjs prompt 2
node scripts/discernment/goblet/final.mjs oracle
```

Capture and scores are in the run directory, with signed native Witness receipts stored locally in Git. The ephemeral recorder signature attributes the capture to this local recorder, not the provider or device registry. No production Witness write or delegated authority changed. Actual provider build IDs, seed, latency and usage are unavailable. Both models were asked not to use tools; context isolation is not a physical sandbox. Single staged batch and single exploratory optimization are not qualification or a statistically powered comparison. A larger withheld corpus and independently designed ambiguous scenarios remain required.
