# Masa offline adapter intake (draft)

Scope: independent provider-neutral offline reference only. Source [atlas-masa-adapter PR #1](https://github.com/hometradescompany-director/atlas-masa-adapter/pull/1), head 4b16b75ac72287aaecb4a96d619d7da6f70ee8c354786a8ffb9be35059e120e1. Source main 4232e61cd5c8b129c63ce469d73d976c936916748c66c0ad5890371d0c6d391f added ecosystem documentation to the bootstrap README; retain that context here: narrow typed boundary, permissioned exchange, provenance, independent upstream authority, no official affiliation, no live provider integration. The implementation PR remains open and unmergeable in its source repository; no source repository change or upstream acceptance is asserted.

Related [masa-oracle fork PR #1](https://github.com/hometradescompany-director/masa-oracle/pull/1), head 6d6aaa28f9403c23d45eba66031078e5abe9a194, is a separate Go API change and is NOT imported or activated. Retain adapter Apache-2.0 LICENSE and NOTICE containing MIT upstream attribution.

The adapter is SHA-256 Git; Hero is SHA-1 Git. This intake began as an exact tracked-file snapshot, not a native ancestry merge. Source commits and object IDs remain in their original repository. All tracked blobs were verified against the original Git hashes before staging. Review fixes subsequently modified `src/client.ts`, `src/receipt.ts`, and `test/adapter.test.js`; the inventory below records the original blobs, not their current contents. No main dependency or lockfile changes, runtime imports, routes, credentials, staking, spending, live transport, data transmission or deployment. Mock execution only; a caller-supplied live transport interface does not constitute authenticated authority. Any live wiring requires separate approval and receiver-side policy verification.

Notebook Node v24.24.0: locked install (scripts disabled), strict typecheck/build, 12/12 Node tests and synthetic example passed. Source CI had two successful verify checks; no full Hero certification asserted. Root isolated CI runs the same offline checks and leaves existing gates untouched. Keep draft until review. Rollback: abandon draft; no live state changed.

## Original SHA-256 Git blob inventory
Hero base: 29edeb8e224906e020a0a267001273f80138d1a1
100644 blob ebfd4ac3d5014cbe44035c68c0c01ae02f792d91b1c35cdaaa39fb0041955c35	.github/workflows/ci.yml
100644 blob eab8f4e6e1af8694f06f8d669ebc7892bc9344ac93878948d3e00aef8aba0d35	.gitignore
100644 blob cdeca6a23e33c5a619588129bf331e98d9a842bc7239b6c1cbe9d5cae8f6419c	CONTRIBUTING.md
100644 blob ed43975fbdc3084195eb94723b5f6df44eeeed1cdda7db0c7121edf5d84569ab	LICENSE
100644 blob d9c0b48dd9799e7d81bcd13bf02c7eca334897e344fcb98b4e87ada262dd3e9e	NOTICE
100644 blob d03fab2c37d95c38580f1fabb5cc112b5e62fa4037c8ff379b7b98748aedca51	README.md
100644 blob 11ef2c2d67405b5fcad1f5af5f39659acc28dbace2a1d0a0de4e452976c29515	SECURITY.md
100644 blob d7267bf28062a46deb45db5e002b417bbdcbaca0da171bdf4cfc189720e063db	examples/offline.ts
100644 blob 975b091eef00f65bacb5fff84f9a2f4b0b69521bc3e4eff16a78c0d6bb32211f	package-lock.json
100644 blob f0150b971c657d3bbd82414849fcff71da05387b8574f673f8f162c5e7f50e27	package.json
100644 blob 16e01fd966feb8b100ef59b695f0b65bbbf9455aa922f103536b04a9128c3ef7	src/client.ts
100644 blob f2d073dc1f55138749569eeb1c53f29e3ef45f0aa8076b1d67ac4c84d90fb233	src/contracts.ts
100644 blob fa6ea62243f12ffac57f0c61c9b410db9513c8bd5893fb1f8f674c905a83676c	src/errors.ts
100644 blob 76f235a3e69ff601cafca232307d4a75191ca0a71ea818edb1adef3311ef5b27	src/index.ts
100644 blob 6fe5f18ad21b94ea2ecace8635b47978f29aedd0043c5b816fed0f86a5f47af0	src/mock-transport.ts
100644 blob f89e52dac3e63f35823f5566ee31053bb009eaccb0d2b19118cee1a50811d159	src/receipt.ts
100644 blob f243c03f4358833285ae05f8d7ed2d89ece33e06d84c04f5e55307c7f9651b0f	test/adapter.test.js
100644 blob 074df0de7f5a517f9e8964b10bc315d58c26369fe62eeb34c79b4c9a4d09a2fb	tsconfig.example.json
100644 blob 96428d703d0e3dc67483c4c73a2bce0687f553731bf7f937e701f10e91d0b803	tsconfig.json
