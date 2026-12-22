# Atlas ratification batch — 2026-12-22 (Brisbane)

Maintainer Jarrod Cobb explicitly authorized reconciliation and merge conditional on full CI. Authorization includes the listed 18 candidates plus #323; the review distinguishes source preservation from runtime activation, deployment, research validation, and operational authority. This integration contains 18 of the 19 candidates. All source heads were previously green in GitHub's exact-head check rollup; fresh integration CI remains required.

Canonical starting commit: `4acd497825e285087e1f704723a3f6b0f0acf24f`.

| PR | Original head | Integration standing |
| --- | --- | --- |
| #171 | `5db18c5ce78803664f00e785feed1457ca66ea38` | Ancestry preserved; canonical Puppeteer gate retained |
| #187 | `9776efad6a7c0e1e6a9db7f847db08e99c55ce15` | Ancestry preserved |
| #191 | `12ddc9f5185df13dba8f06d57e8344384a5ce41f` | Ancestry preserved |
| #193 | `ed0c90758b939fac6e0cc25851c7d4eb8c3063f5` | Ancestry preserved |
| #205 | `b096cc40dfc02fdcdf422c2a67649b0e94ebe210` | Ancestry preserved |
| #246 | `18fa31bff1b653d845a2647c53d56fa964fcc3b1` | Ancestry preserved; canonical Puppeteer gate retained |
| #258 | `5d48228afe1bdf7bf69e010bb39373eb9ca16bef` | Ancestry preserved |
| #277 | `e802bd9d6e7c8bdd2ccba220d5c92f3e0e541d33` | Ancestry preserved |
| #295 | `2e334ff4baf61ed39e837399fcefca47f79c00fd` | Ancestry preserved |
| #296 | `3d6a32b9f0ca0a9073f8111191ebd27d3986e893` | Ancestry preserved |
| #297 | `41e2886785a18a88a37386f06bc8f1b68382ba9e` | Ancestry preserved |
| #298 | `4a12ff518a93c0a90177aecddbfd0920d2b81d7c` | Ancestry preserved |
| #299 | `08cb963c5a8810bf3d07670bfa8e433bd3f79a6c` | Ancestry preserved |
| #300 | `f64f56e33c8107923a1735ebb8c9616cb9b2cabb` | Ancestry preserved |
| #309 | `d8719a00d1be27869efcdd36898e7ddd22beb72b` | Ancestry preserved |
| #311 | `3a3694fb9bad7767aa55368fe8e52a53c2c04478` | Ancestry preserved |
| #314 | `52c4e0e5bbb4151315db3462240ed1b8acb03d99` | Ancestry preserved |
| #323 | `27baf91a8fb2793ba1b65d25a0297cb55ceda511` | Ancestry preserved |

- #224 excluded from this batch: its approval migration inventory requires re-reconciliation with main's later migration receipts; full migration replay, tenant-policy validation and independent-transaction tests are still unverified. The existing focused 12 pgTAP assertions are retained in its source PR and are not full database certification.
- #171/#246: the identical obsolete Ubuntu/Playwright runner pin was the only conflict in each; current canonical bundled Chromium workflow retained. No substantive contract or regression test dropped.
- #187 includes its original PWA build/test change as well as documentation; it is not docs-only for this certification.
- #191, #193, #258, #277, #296, #298, #300, #309, #311 and #314 retain their source evidence/candidate/research boundaries. Merging documentation does not promote the experiments to runtime or ratify speculative claims.
- #205 new-source lint guard and #299 source-local promotion-review intake are included; no cross-repository execution, credentials, deployment or automatic promotion is granted.
- #323 remains an explicit-input delivery transport; no claim of live account-wide capture or deployed data handling.
- Historical source text remains attributable to its creation time; old draft/hold language describes that earlier standing, not an indefinite veto on merging this reviewed bounded batch.

Verification required: exact integration head, complete hosted full-suite certification (typecheck, tests and production build), all applicable gates, no red/incomplete checks; verify canonical base has not moved before merge. Preserve source branches and original commits. Rollback is a reviewed revert of the integration merge, not history rewrite.
