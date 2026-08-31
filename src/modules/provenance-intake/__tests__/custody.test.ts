import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import {
  captureTimeCandidateFromFilename,
  custodyFilename,
  buildManifest,
  pendingEntry,
  annotateDuplicates,
  DRIVE_READ_ONLY_VERBS,
  DRIVE_READONLY_SCOPE,
  FORBIDDEN_DRIVE_VERB_STEMS,
  CUSTODY_MANIFEST_KIND,
  type CustodyEntry,
  type DriveFileMetadata,
} from "..";
import { digestBytes } from "@/witness/protocol/hash";

const adapterSource = readFileSync("src/modules/provenance-intake/drive-readonly.server.ts", "utf8");
const contractSource = readFileSync("src/modules/provenance-intake/drive-readonly.contract.ts", "utf8");

const file = (over: Partial<DriveFileMetadata> = {}): DriveFileMetadata => ({
  id: "1abcDEF",
  name: "Screenshot_20240131_142233_Chrome.jpg",
  mimeType: "image/jpeg",
  sizeBytes: 1024,
  createdTime: "2025-06-01T09:00:00.000Z",
  modifiedTime: "2025-06-01T09:00:00.000Z",
  md5Checksum: null,
  ...over,
});

describe("drive adapter contract is structurally read only", () => {
  it("exposes only list/get/download verbs", () => {
    expect([...DRIVE_READ_ONLY_VERBS]).toEqual(["listFolder", "getFile", "downloadFile"]);
    const declared = [...contractSource.matchAll(/^\s{2}(\w+)\(/gm)].map((m) => m[1]);
    expect(declared.sort()).toEqual(["downloadFile", "getFile", "listFolder"]);
  });

  it("declares no mutation verb anywhere in the adapter", () => {
    const exported = [...adapterSource.matchAll(/async (\w+)\(/g)].map((m) => (m[1] ?? "").toLowerCase());
    for (const name of exported) {
      for (const stem of FORBIDDEN_DRIVE_VERB_STEMS) {
        expect(name.includes(stem)).toBe(false);
      }
    }
  });

  it("issues GET requests only", () => {
    expect(adapterSource).not.toMatch(/method:\s*"(POST|PUT|PATCH|DELETE)"/);
    expect(adapterSource).toMatch(/method: "GET"/);
  });

  it("requests the readonly scope only", () => {
    expect(DRIVE_READONLY_SCOPE).toBe("https://www.googleapis.com/auth/drive.readonly");
    expect(adapterSource).not.toContain("auth/drive.file");
    expect(adapterSource).not.toContain("auth/cloud-platform");
  });
});

describe("capture time candidate", () => {
  it("derives deterministically from an Android screenshot filename", () => {
    const a = captureTimeCandidateFromFilename("Screenshot_20240131_142233_Chrome.jpg");
    const b = captureTimeCandidateFromFilename("Screenshot_20240131_142233_Chrome.jpg");
    expect(a).toEqual(b);
    expect(a).toEqual({ value: "2024-01-31T14:22:33", basis: "filename", standing: "derived" });
  });

  it("never substitutes Drive created time", () => {
    const entry = pendingEntry("folder", file({ name: "IMG_random.jpg" }));
    expect(entry.captureTimeCandidate).toBeNull();
    expect(entry.sourceCreatedTime).toBe("2025-06-01T09:00:00.000Z");
  });

  it("refuses impossible dates rather than inventing one", () => {
    expect(captureTimeCandidateFromFilename("Screenshot_20240230_142233.jpg")).toBeNull();
    expect(captureTimeCandidateFromFilename("Screenshot_20240131_996133.jpg")).toBeNull();
  });
});

describe("custody object naming", () => {
  it("maps unsafe names to safe deterministic names and preserves the original", () => {
    const unsafe = "Screenshot 2024/01/31 «weird»?.jpg";
    const safe = custodyFilename("1abc/DEF", unsafe);
    expect(safe).toMatch(/^[A-Za-z0-9._-]{1,180}$/);
    expect(safe).toBe(custodyFilename("1abc/DEF", unsafe));
    const entry = pendingEntry("folder", file({ name: unsafe }));
    expect(entry.originalName).toBe(unsafe);
  });
});

describe("sha-256 custody verification", () => {
  it("detects a mismatch between source and custody bytes", async () => {
    const source = await digestBytes(new TextEncoder().encode("original"));
    const custody = await digestBytes(new TextEncoder().encode("tampered"));
    expect(source === custody).toBe(false);
    expect(source).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe("manifest", () => {
  const copied = (over: Partial<CustodyEntry> = {}): CustodyEntry => ({
    ...pendingEntry("folder", file()),
    sourceSha256: "a".repeat(64),
    custodySha256: "a".repeat(64),
    custodyObjectPath: "raw/unattributed/2025-06-01/1abcDEF__x.jpg",
    hashMatch: true,
    copiedAt: "2026-08-31T01:00:00.000Z",
    status: "copied",
    ...over,
  });

  it("keeps sourceCreatedTime, captureTimeCandidate and copiedAt distinct", () => {
    const m = buildManifest({
      runId: "r", folderId: "folder", startedAt: "s", completedAt: "c",
      mode: "canary", absence: null, entries: [copied()],
    });
    const e = m.entries[0]!;
    expect(e.sourceCreatedTime).toBe("2025-06-01T09:00:00.000Z");
    expect(e.captureTimeCandidate?.value).toBe("2024-01-31T14:22:33");
    expect(e.copiedAt).toBe("2026-08-31T01:00:00.000Z");
    expect(new Set([e.sourceCreatedTime, e.captureTimeCandidate?.value, e.copiedAt]).size).toBe(3);
  });

  it("records the read-only invariant and counts", () => {
    const m = buildManifest({
      runId: "r", folderId: "folder", startedAt: "s", completedAt: "c",
      mode: "canary", absence: null,
      entries: [copied(), copied({ sourceFileId: "z", status: "failed", hashMatch: false })],
    });
    expect(m.kind).toBe(CUSTODY_MANIFEST_KIND);
    expect(m.source.sourceMutated).toBe(false);
    expect(m.source.accessMode).toBe("read_only");
    expect(m.counts).toMatchObject({ copied: 1, failed: 1, total: 2 });
    expect(m.totalSourceBytes).toBe(2048);
    expect(m.totalCopiedBytes).toBe(1024);
  });

  it("types failures and unknowns instead of omitting them", () => {
    const m = buildManifest({
      runId: "r", folderId: "folder", startedAt: "s", completedAt: "c",
      mode: "dry_run",
      absence: { reason: "drive_auth_not_configured", detail: "no key" },
      entries: [
        { ...pendingEntry("folder", file()), status: "failed", absence: { reason: "permission_denied", detail: "403" } },
      ],
    });
    expect(m.absence?.reason).toBe("drive_auth_not_configured");
    expect(m.entries[0]!.absence?.reason).toBe("permission_denied");
    expect(m.entries[0]!.sourceSha256).toBeNull();
  });

  it("relates duplicates by hash without collapsing source identity", () => {
    const [a, b] = annotateDuplicates([
      copied({ sourceFileId: "one" }),
      copied({ sourceFileId: "two" }),
    ]);
    expect(a!.duplicateOfSourceFileId).toBeNull();
    expect(b!.duplicateOfSourceFileId).toBe("one");
    expect(b!.sourceFileId).toBe("two");
  });

  it("makes no historical observed claim in Part One", () => {
    const m = buildManifest({
      runId: "r", folderId: "folder", startedAt: "s", completedAt: "c",
      mode: "canary", absence: null, entries: [copied()],
    });
    expect(JSON.stringify(m)).not.toContain("observed");
    expect(m.entries[0]!.captureTimeCandidate?.standing).toBe("derived");
  });
});

describe("rerun idempotency", () => {
  const custodySource = readFileSync("src/modules/provenance-intake/custody.server.ts", "utf8");

  it("anchors the object path to source metadata, not run time", () => {
    expect(custodySource).toContain("function dayAnchor");
    expect(custodySource).toContain("uploadObject(intent, bytes, anchor)");
  });

  it("checks for an existing object and reports already_present rather than recopying", () => {
    expect(custodySource).toContain("existingObject(plannedPath)");
    expect(custodySource).toContain('"already_present"');
  });

  it("fails explicitly when an existing object does not match the source hash", () => {
    expect(custodySource).toContain("hash_mismatch");
  });
});
