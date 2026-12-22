# Pinned three-way source comparison: six-file evidence slice

Date: 2026-11-25. Parent recovery issue: #264. Production delivery issue #254 remains independent.

## Scope and method

Compared GitHub `hometradescompany-director/atlas` default-branch files, GitHub `hometradescompany-director/onsite-hero-app` default-branch files, and Lovable Atlas project `d387b620-9214-499c-9e87-1890a12131ad` explicitly read at commit `adf164a3955f2e7ce8be96cf53ec25e0006d1bdb`. GitHub file reads were **not SHA-pinned**, so this is a sampled observation rather than an immutable three-way snapshot. GitHub blob SHAs are retained below. Lovable's file reader returned content without a terminal newline for five files, so comparisons distinguish byte-exact and one-final-newline-normalised equality. Normalisation removes at most one trailing LF, not arbitrary whitespace.

| File | Original Atlas | Hero blob SHA | Original vs Hero | Hero vs Lovable |
|---|---|---|---|---|
| `package.json` | `1dcbabb81592b5067b071ee1160ff3795332f29d` | `0ca2baa8debb7101c5f8dd430481c1f81fce073f` | Different | Equal after terminal-LF normalisation |
| `src/index.ts` | `800a80b7d0de196e98cec388c786dcaeabc9998b` | `403cdf63c68962a41291739476c59d600dadd814` | Different | Equal after terminal-LF normalisation |
| `src/components/atlas/AtlasShell.tsx` | `ec1b27c2b98084d28a6c899dfd7314579861292e` | `ec1b27c2b98084d28a6c899dfd7314579861292e` | Identical blob | Equal after terminal-LF normalisation |
| `src/components/atlas-public/AtlasChamberScene.tsx` | 404 at path | `96b822cb1353d10737b31781f26ddcd17771b910` | Hero-only at inspected path | Byte-exact equal |
| `drizzle.config.ts` | 404 at path | `466668f366d59b51c678238a2fd148b2659558fa` | Hero-only at inspected path | Equal after terminal-LF normalisation |
| `src/components/atlas/home/AtlasSpatialStage.tsx` | `dfd6efb1e6f72dcd7230cc8a6300b282c967b728` | `dfd6efb1e6f72dcd7230cc8a6300b282c967b728` | Identical blob | Equal after terminal-LF normalisation |

**Important:** original-vs-Hero is **two identical, two different, two missing at path**; presence at path does not prove functionality or ownership. Matching Lovable commit identifier and Hero HEAD were reported in an earlier checkpoint, but current GitHub main commit SHA was not separately fetched in this slice. Do not overinterpret this sample as full lineage identity or sync health.

## Decision and next implementation slice

Preserve original Atlas and Hero independently. Do not copy `AtlasChamberScene.tsx` or Drizzle configuration into original Atlas without inspecting route integration, dependencies, security, database architecture, and whether the owning runtime already uses them. Next, pin both GitHub HEADs, obtain recursive trees or bounded directory manifests, classify file-level differences, and establish an actual feature provenance map. Keep this evidence-only PR draft until reviewed; no runtime tests were run because no runtime code was changed.
