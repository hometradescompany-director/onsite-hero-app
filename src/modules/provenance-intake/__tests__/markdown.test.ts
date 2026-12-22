import { describe, expect, it } from "vitest";
import {
  MARKDOWN_CUSTODY_MANIFEST_KIND,
  parseMarkdownCustodyManifest,
  reconcileDiamondWorkReceipts,
  type MarkdownManifestInput,
} from "..";

const input = (): MarkdownManifestInput => ({
  source: {
    provider: "github",
    containerRef: "hometradescompany-director/atlas",
    path: "docs/history.md",
    versionRef: "a".repeat(40),
    mimeType: "text/markdown",
  },
  times: {
    authoredAt: "2026-01-01T00:00:00.000Z",
    modifiedAt: "2026-01-02T00:00:00.000Z",
    capturedAt: null,
    importedAt: "2026-10-10T09:00:00.000Z",
  },
  authorisation: {
    explicitlyAuthorised: true,
    authorisationRef: "issue:170",
    authorisedAt: "2026-10-10T08:00:00.000Z",
  },
  originalBytes: new TextEncoder().encode("# Historical record\n\nExact source text.\n"),
});

describe("offline Markdown custody manifest", () => {
  it("preserves exact authorised bytes, identity/version and separate times in a dry run", async () => {
    const source = input();
    const manifest = await parseMarkdownCustodyManifest(source);
    source.originalBytes[0] = 0;

    expect(manifest.kind).toBe(MARKDOWN_CUSTODY_MANIFEST_KIND);
    expect(manifest.mode).toBe("dry_run");
    expect(manifest.source.versionRef).toBe("a".repeat(40));
    expect(manifest.times).toMatchObject({
      authoredAt: "2026-01-01T00:00:00.000Z",
      capturedAt: null,
    });
    expect(new TextDecoder().decode(manifest.originalBytes)).toContain("# Historical record");
    expect(manifest.sourceSha256).toMatch(/^[0-9a-f]{64}$/);
    expect(manifest.custodyState).toBe("not_copied");
    expect(manifest.heading).toBe("Historical record");
  });

  it("does not retain mutable source bytes or metadata references", async () => {
    const source = input();
    const manifest = await parseMarkdownCustodyManifest(source);

    manifest.originalBytes[0] = 0;
    manifest.source.path = "changed.md";
    manifest.times.importedAt = "2026-12-01T00:00:00.000Z";
    manifest.authorisation.authorisationRef = "changed";

    expect(new TextDecoder().decode(source.originalBytes)).toContain("# Historical record");
    expect(source.source.path).toBe("docs/history.md");
    expect(source.times.importedAt).toBe("2026-10-10T09:00:00.000Z");
    expect(source.authorisation.authorisationRef).toBe("issue:170");
  });

  it("refuses Drive-native Docs instead of pretending they contain raw Markdown", async () => {
    await expect(
      parseMarkdownCustodyManifest({
        ...input(),
        source: {
          ...input().source,
          provider: "google_drive",
          mimeType: "application/vnd.google-apps.document",
        },
      }),
    ).rejects.toThrow("not raw Markdown");
  });

  it.each([
    [
      "missing authorisation",
      { authorisation: { ...input().authorisation, explicitlyAuthorised: undefined } },
    ],
    [
      "false authorisation",
      { authorisation: { ...input().authorisation, explicitlyAuthorised: false } },
    ],
    ["blank container ref", { source: { ...input().source, containerRef: " " } }],
    ["blank source path", { source: { ...input().source, path: "" } }],
    ["blank version ref", { source: { ...input().source, versionRef: "\t" } }],
    ["null importedAt", { times: { ...input().times, importedAt: null } }],
    ["malformed importedAt", { times: { ...input().times, importedAt: "not-a-time" } }],
    ["null authorisedAt", { authorisation: { ...input().authorisation, authorisedAt: null } }],
    [
      "malformed authorisedAt",
      { authorisation: { ...input().authorisation, authorisedAt: "not-a-time" } },
    ],
    ["unsupported provider", { source: { ...input().source, provider: "dropbox" } }],
  ])("rejects %s at the untyped boundary", async (_case, override) => {
    await expect(
      parseMarkdownCustodyManifest({ ...input(), ...override } as MarkdownManifestInput),
    ).rejects.toThrow();
  });

  it("rejects invalid UTF-8 instead of normalising the source bytes", async () => {
    await expect(
      parseMarkdownCustodyManifest({
        ...input(),
        originalBytes: new Uint8Array([0xc3, 0x28]),
      }),
    ).rejects.toThrow();
  });
});

describe("Diamond GitHub receipt reconciliation", () => {
  it("creates separately typed candidate links without causal proof", () => {
    const [link] = reconcileDiamondWorkReceipts({
      receipts: [
        {
          kind: "issue",
          repository: "hometradescompany-director/atlas",
          ref: "17",
          url: "https://github.com/hometradescompany-director/atlas/issues/17",
          sourceOccurredAt: null,
          observedAt: "2026-10-10T09:00:00.000Z",
          sourceIdentityStanding: "source_asserted",
        },
      ],
      targets: [
        {
          kind: "markdown_document",
          ref: "github:atlas:docs/history.md",
          evidenceLevel: "source_bytes",
        },
      ],
    });

    expect(link).toMatchObject({
      relationship: "candidate_related",
      relationshipStanding: "candidate",
      causalStanding: "not_inferred",
    });
    expect(link?.unknowns.join(" ")).toContain("not a signed Atlas event receipt");
  });
});
