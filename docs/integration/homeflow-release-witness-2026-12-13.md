# HomeFlow release-specific witness — 13 December 2026

## Authority and source

This is an Atlas-only correction in draft `drft_01m9prfaf9ewmtr5p9txeffqfk`. No HomeFlow project edit, production database access, secret change, deployment, publication or draft merge was performed.

The observations below were supplied by Jarrod Cobb in the request. The independent observers are Windows NewBook_11 and the connected Lovable project observation, not fresh probes by this agent. Historical publish-settings evidence is attributed to project messages dated 6 December 2026. This record preserves that provenance rather than presenting supplied evidence as an agent verification.

## Dated witness

At **2026-12-13T03:52:06Z**, Windows NewBook_11 made `GET https://habitat-hacks.lovable.app/` and observed:

| Field | Observation |
| --- | --- |
| HTTP status | 200 |
| Page title | Hometradesco - Designing homes that finally feel right |
| HTML `data-commit-sha` | `63649da28e2900e454e43c5df2f01fc98ff2b4b9` |
| Response `x-deployment-id` | `psr2.80a4afe5-0072-4711-b1c6-9c1101f47cfb.1797738724.tWcbtDHbwZqwmM_FU4ZyYaQkX4_DuC7YufMEKyN_WcM` |
| Response `Date` | Sun 13 Dec 2026 03:52:06 GMT |

The independently connected **Home Flow AI** project `bf557339-512f-4d4a-bd60-035578465ed6` reports `is_published=true`, `publish_audience=public`, and editor head `43be1b9d22c87e9442925352340764260b17f7f1`.

The historical authoritative Lovable publish-settings investigation, recorded in project messages dated **2026-12-06**, identifies published URL `https://habitat-hacks.lovable.app`, `published_at=2026-09-15T23:57:42Z`, and published source version `63649da28e2900e454e43c5df2f01fc98ff2b4b9`.

## Conclusion and boundaries

The served HTML commit matches the historical published source version at the same public URL and is associated with the same existing Lovable project. This satisfies the release-specific witness required by Atlas's existing HomeFlow production-version projection **as a dated observation**, closing that evidence gap. It is not a guarantee that later responses serve the same revision.

The editor SHA remains a different source fact. The deployment ID is retained only as response metadata: it may rotate and does not alone attest a source commit. HTTP 200 establishes that response's reachability, not runtime health, availability over time, functional correctness or security. Runtime health remains unknown.

September preview and unpublished observations, the 6 December publication observation, repository declarations and historical failed searches remain intact. The prior outstanding-gap statement in `homeflow-heartbeat-evidence-2026-12-06.md` is historical and superseded only for production release-version evidence by this record.

## Projection and verification

- Existing `homeflow-evidence.ts`: adds the attributed dated witness; projects the observed production source version; enumerates only genuinely absent facts and includes the release among witnessed observations.
- Existing Atlas Home model: reconciles HomeFlow's unknown release-evidence alert to a steady evidence signal. Preserves historical product readings, runtime-health absence, degraded readings and unrelated products' alerts. No new registry, transport, authority or product truth store.
- Regression tests cover release versus editor versus deployment ID, historical publication and preview preservation, witness timestamps, unknown runtime health, missing/unwitnessed fallback alerts and unrelated/degraded alert preservation.
- Existing evidence-intake forms remain draft-only revalidation templates; no values were submitted and no draft was promoted through those forms.

Verification: `bun run test -- src/atlas/home/__tests__ src/modules/software/__tests__ --maxWorkers=2` passed **37 files / 460 tests**, with zero failures or skips. Platform build feedback after the final source change reported **build OK**; `git diff --check` passed. No full production build or browser check was run for this pure evidence-projection correction. This record does not claim independent provider reprobes, production checks or publication.