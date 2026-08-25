import { describe, expect, it } from "vitest";
import type { GithubInstallationReport } from "../github-inspect.server";
import { clampInterval, diffFingerprints, fingerprintReport, isDue } from "../github-watch";

function report(overrides: Partial<GithubInstallationReport> = {}): GithubInstallationReport {
  return {
    status: "ok",
    statement: "observed",
    observedAt: "2026-08-25T00:00:00.000Z",
    viewer: { login: "octo", type: "User", id: 1, name: null },
    organisations: [{ login: "endless", id: 2, description: null }],
    installations: [
      {
        id: 10,
        appSlug: "lovable",
        accountLogin: "endless",
        accountType: "Organization",
        repositorySelection: "selected",
        permissions: [{ scope: "metadata", level: "read" }],
        events: [],
        repositories: [{ fullName: "endless/atlas", private: true, archived: false }],
        repositoriesEnumerable: true,
      },
    ],
    focusAccount: "endless",
    focusFound: true,
    probes: [],
    ...overrides,
  };
}

describe("github watch fingerprinting", () => {
  it("returns no changes on the first observation", () => {
    expect(diffFingerprints(null, fingerprintReport(report()))).toEqual([]);
  });

  it("returns no changes when nothing material moved", () => {
    const a = fingerprintReport(report());
    const b = fingerprintReport(report({ observedAt: "2026-08-26T00:00:00.000Z" }));
    expect(diffFingerprints(a, b)).toEqual([]);
  });

  it("flags a repository selection change", () => {
    const before = fingerprintReport(report());
    const after = fingerprintReport(
      report({
        installations: [
          { ...report().installations[0]!, repositorySelection: "all" },
        ],
      }),
    );
    const changes = diffFingerprints(before, after);
    expect(changes.map((c) => c.kind)).toContain("repository-selection");
    expect(changes[0]!.severity).toBe("critical");
  });

  it("flags removed repositories and withdrawn permissions", () => {
    const before = fingerprintReport(report());
    const after = fingerprintReport(
      report({
        installations: [
          { ...report().installations[0]!, repositories: [], permissions: [] },
        ],
      }),
    );
    const kinds = diffFingerprints(before, after).map((c) => c.kind);
    expect(kinds).toContain("repository-membership");
    expect(kinds).toContain("permissions");
  });

  it("flags a changed authenticated identity and lost auth", () => {
    const before = fingerprintReport(report());
    const after = fingerprintReport(
      report({ status: "unauthorised", viewer: null, installations: [] }),
    );
    const kinds = diffFingerprints(before, after).map((c) => c.kind);
    expect(kinds).toContain("auth-status");
    expect(kinds).toContain("viewer-identity");
    expect(kinds).toContain("installation-removed");
  });
});

describe("watch scheduling helpers", () => {
  it("clamps intervals into the allowed band", () => {
    expect(clampInterval(1)).toBe(15);
    expect(clampInterval(999999)).toBe(10080);
    expect(clampInterval("abc")).toBe(360);
  });

  it("treats a never-run enabled schedule as due", () => {
    expect(isDue({ enabled: true, interval_minutes: 60, last_run_at: null })).toBe(true);
    expect(isDue({ enabled: false, interval_minutes: 60, last_run_at: null })).toBe(false);
  });

  it("waits for the interval to elapse", () => {
    const now = Date.parse("2026-08-25T12:00:00.000Z");
    expect(
      isDue({ enabled: true, interval_minutes: 60, last_run_at: "2026-08-25T11:30:00.000Z" }, now),
    ).toBe(false);
    expect(
      isDue({ enabled: true, interval_minutes: 60, last_run_at: "2026-08-25T10:30:00.000Z" }, now),
    ).toBe(true);
  });
});
