import { describe, expect, it } from "vitest";
import { CUSTODY_SNAPSHOT, operationalSnapshot } from "../custody";
import {
  blocker,
  canAttemptWrite,
  evaluateRedundancy,
  extractRecordedSourceCommit,
  resolveTarget,
  type MirrorTarget,
} from "../mirror";
import * as mirrorModule from "../mirror";
import * as serverModule from "../mirror.server";
import * as functionsModule from "../mirror.functions";
import { readFileSync } from "node:fs";

const target: MirrorTarget = { owner: "acme", repo: "atlas-mirror", branch: "main" };

describe("immutable custody snapshot", () => {
  it("records the exact preserved commit, tree and file count", () => {
    expect(CUSTODY_SNAPSHOT.commit).toBe("da09f23d97fd6e8c9b43c34b412ba5e9fb955584");
    expect(CUSTODY_SNAPSHOT.tree).toBe("2e58dd5cfaddb5c04a8d02711668ce33161d5e12");
    expect(CUSTODY_SNAPSHOT.fileCount).toBe(1309);
  });

  it("is a literal source fact, never derived from the current HEAD", () => {
    const source = readFileSync(new URL("../custody.ts", import.meta.url), "utf8");
    expect(source).not.toMatch(/rev-parse|execFile|child_process|process\.env/);
    expect(source).toContain("da09f23d97fd6e8c9b43c34b412ba5e9fb955584");
  });

  it("cannot be regenerated: no generator script writes a custody module", () => {
    // The former HEAD-derived generator (scripts/github-mirror-manifest.mjs +
    // pinned.ts) is removed; nothing in the tree may recreate custody facts.
    expect(() => readFileSync("scripts/github-mirror-manifest.mjs")).toThrow();
    expect(() => readFileSync("src/modules/software/github-mirror/pinned.ts")).toThrow();
  });

  it("cannot be confused with an operational snapshot by type or discriminant", () => {
    const op = operationalSnapshot({
      commit: "f".repeat(40),
      tree: "e".repeat(40),
      fileCount: 1312,
      observedAt: "2026-08-29T07:00:00.000Z",
    });
    expect(op.kind).toBe("operational");
    expect(CUSTODY_SNAPSHOT.kind).toBe("custody");
    expect(op.kind).not.toBe(CUSTODY_SNAPSHOT.kind);
    // A moving HEAD value never becomes the custody fact.
    expect(CUSTODY_SNAPSHOT.commit).not.toBe(op.commit);
  });
});

describe("resolveTarget", () => {
  it("has no default owner or repository", () => {
    expect(resolveTarget({})).toBeNull();
    expect(resolveTarget({ GITHUB_MIRROR_OWNER: "acme" })).toBeNull();
    expect(resolveTarget({ GITHUB_MIRROR_REPO: "atlas" })).toBeNull();
  });

  it("never falls back to a personal account", () => {
    const source = readFileSync(new URL("../mirror.ts", import.meta.url), "utf8");
    expect(source).not.toContain("hometradescompany-director/atlas");
    expect(resolveTarget({})).toBeNull();
  });

  it("resolves only a fully explicit target, defaulting the branch to main", () => {
    expect(resolveTarget({ GITHUB_MIRROR_OWNER: "acme", GITHUB_MIRROR_REPO: "vault" })).toEqual({
      owner: "acme",
      repo: "vault",
      branch: "main",
    });
  });
});

describe("write authority", () => {
  it("blocks write-capable operations when owner is missing", () => {
    expect(canAttemptWrite(resolveTarget({ GITHUB_MIRROR_REPO: "vault" }))).toBe(false);
  });

  it("blocks write-capable operations when repo is missing", () => {
    expect(canAttemptWrite(resolveTarget({ GITHUB_MIRROR_OWNER: "acme" }))).toBe(false);
  });

  it("allows only a fully explicit target", () => {
    expect(canAttemptWrite(target)).toBe(true);
  });
});

describe("evaluateRedundancy", () => {
  const base = {
    observedAt: "2026-08-29T07:00:00.000Z",
    target,
    lastSuccessfulBackupAt: null,
  };

  it("verifies the existing custody copy when its tree equals the custody tree", () => {
    const report = evaluateRedundancy({
      ...base,
      repositoryExists: true,
      repositoryPrivate: true,
      head: {
        commitSha: "92c4858b89082d5f900c0ec8687d094b60e1c7e0",
        treeSha: CUSTODY_SNAPSHOT.tree,
        committedAt: null,
        recordedSourceCommit: CUSTODY_SNAPSHOT.commit,
      },
      blockers: [],
    });
    expect(report.state).toBe("verified");
    expect(report.statement).toContain(CUSTODY_SNAPSHOT.tree);
    expect(report.readOnly).toBe(true);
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

  it("types an unconfigured target as unknown, never as absence of backup", () => {
    const report = evaluateRedundancy({
      ...base,
      target: null,
      repositoryExists: false,
      repositoryPrivate: null,
      head: null,
      blockers: [blocker("target-unconfigured")],
    });
    expect(report.state).toBe("unknown");
    expect(report.blockers[0]?.code).toBe("target-unconfigured");
  });

  it("types missing authority as unknown", () => {
    const report = evaluateRedundancy({
      ...base,
      repositoryExists: false,
      repositoryPrivate: null,
      head: null,
      blockers: [blocker("github-connection-missing")],
    });
    expect(report.state).toBe("unknown");
    expect(report.statement).toContain("not proof that no backup exists");
  });

  it("reports a missing repository without any creation affordance", () => {
    const report = evaluateRedundancy({
      ...base,
      repositoryExists: false,
      repositoryPrivate: null,
      head: null,
      blockers: [blocker("repository-missing")],
    });
    expect(report.state).toBe("unknown");
    expect(report.blockers[0]?.statement).toContain("will not create it");
  });
});

describe("extractRecordedSourceCommit", () => {
  it("reads the preserved source commit from a mirror commit message", () => {
    expect(extractRecordedSourceCommit(`Atlas snapshot — source commit ${CUSTODY_SNAPSHOT.commit}`)).toBe(
      CUSTODY_SNAPSHOT.commit,
    );
  });

  it("returns null when nothing is recorded", () => {
    expect(extractRecordedSourceCommit("initial commit")).toBeNull();
    expect(extractRecordedSourceCommit(null)).toBeNull();
  });
});

describe("no runtime creation authority", () => {
  it("exposes no repository-creation helper anywhere in the module surface", () => {
    for (const mod of [mirrorModule, serverModule, functionsModule]) {
      for (const key of Object.keys(mod)) {
        expect(key).not.toMatch(/create|sync/i);
      }
    }
  });

  it("keeps the server module GET-only against GitHub", () => {
    const source = readFileSync(new URL("../mirror.server.ts", import.meta.url), "utf8");
    expect(source).not.toMatch(/method:\s*"(POST|PUT|PATCH|DELETE)"/);
    expect(source).not.toContain("user/repos");
  });

  it("keeps the cron hook verification-only", () => {
    const source = readFileSync("src/routes/api/public/hooks/github-mirror.ts", "utf8");
    expect(source).toContain("verifyRedundancy");
    expect(source).not.toContain("runMirrorSync");
  });

  it("keeps the admin surface verification-only", () => {
    const source = readFileSync("src/routes/_app.more.github-mirror.tsx", "utf8");
    expect(source).toContain("Verify now");
    expect(source).not.toContain("Sync now");
  });
});
