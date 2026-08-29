import { describe, expect, it } from "vitest";
import {
  DEFAULT_TARGET,
  PINNED_SNAPSHOT,
  blocker,
  evaluateRedundancy,
  extractRecordedSourceCommit,
  resolveTarget,
  shouldCreateRepository,
  type MirrorTarget,
} from "../mirror";

const target: MirrorTarget = { owner: "acme", repo: "atlas", branch: "main", configured: true };
const pinnedSnapshot = { commit: "c".repeat(40), tree: "t".repeat(40), fileCount: 3, generatedAt: "2026-01-01T00:00:00.000Z" };

describe("resolveTarget", () => {
  it("falls back to the documented default and marks it unconfigured", () => {
    const t = resolveTarget({});
    expect(t.owner).toBe(DEFAULT_TARGET.owner);
    expect(t.repo).toBe(DEFAULT_TARGET.repo);
    expect(t.branch).toBe("main");
    expect(t.configured).toBe(false);
  });

  it("uses configured owner/repo/branch", () => {
    const t = resolveTarget({
      GITHUB_MIRROR_OWNER: "acme",
      GITHUB_MIRROR_REPO: "vault",
      GITHUB_MIRROR_BRANCH: "snapshot",
    });
    expect(t).toEqual({ owner: "acme", repo: "vault", branch: "snapshot", configured: true });
  });
});

describe("pinned snapshot", () => {
  it("carries a full commit and tree hash", () => {
    expect(PINNED_SNAPSHOT.commit).toMatch(/^[0-9a-f]{40}$/);
    expect(PINNED_SNAPSHOT.tree).toMatch(/^[0-9a-f]{40}$/);
    expect(PINNED_SNAPSHOT.fileCount).toBeGreaterThan(0);
  });
});

describe("evaluateRedundancy", () => {
  const base = {
    observedAt: "2026-08-29T04:00:00.000Z",
    target,
    lastSuccessfulBackupAt: null,
    pinnedSnapshot,
  };

  it("reports verified when the mirror tree matches the pinned tree", () => {
    const report = evaluateRedundancy({
      ...base,
      repositoryExists: true,
      repositoryPrivate: true,
      head: { commitSha: "a".repeat(40), treeSha: pinnedSnapshot.tree, committedAt: null, recordedSourceCommit: pinnedSnapshot.commit },
      blockers: [],
    });
    expect(report.state).toBe("verified");
    expect(report.statement).toContain(pinnedSnapshot.tree);
  });

  it("reports diverged when trees differ", () => {
    const report = evaluateRedundancy({
      ...base,
      repositoryExists: true,
      repositoryPrivate: true,
      head: { commitSha: "a".repeat(40), treeSha: "d".repeat(40), committedAt: null, recordedSourceCommit: null },
      blockers: [],
    });
    expect(report.state).toBe("diverged");
  });

  it("types missing authority as unknown, never as absence of backup", () => {
    const report = evaluateRedundancy({
      ...base,
      repositoryExists: false,
      repositoryPrivate: null,
      head: null,
      blockers: [blocker("github-connection-missing")],
    });
    expect(report.state).toBe("unknown");
    expect(report.statement).toContain("not proof that no backup exists");
    expect(report.blockers[0]?.code).toBe("github-connection-missing");
  });

  it("stays unknown when the repository is missing", () => {
    const report = evaluateRedundancy({
      ...base,
      repositoryExists: false,
      repositoryPrivate: null,
      head: null,
      blockers: [blocker("repository-missing")],
    });
    expect(report.state).toBe("unknown");
  });
});

describe("extractRecordedSourceCommit", () => {
  it("reads the preserved source commit from a mirror commit message", () => {
    expect(extractRecordedSourceCommit("Atlas snapshot — source commit da09f23d97fd6e8c9b43c34b412ba5e9fb955584")).toBe(
      "da09f23d97fd6e8c9b43c34b412ba5e9fb955584",
    );
  });

  it("returns null when nothing is recorded", () => {
    expect(extractRecordedSourceCommit("initial commit")).toBeNull();
    expect(extractRecordedSourceCommit(null)).toBeNull();
  });
});

describe("shouldCreateRepository", () => {
  it("creates only when the sole blocker is a missing repository", () => {
    expect(shouldCreateRepository({ repositoryExists: false, blockers: [blocker("repository-missing")] })).toBe(true);
  });

  it("never creates on an auth blocker or when the repo exists", () => {
    expect(shouldCreateRepository({ repositoryExists: false, blockers: [blocker("unauthorised")] })).toBe(false);
    expect(shouldCreateRepository({ repositoryExists: true, blockers: [] })).toBe(false);
  });
});
