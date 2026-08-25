// Software Hub — pure fingerprinting and change detection for the GitHub watch.
//
// The watch never mutates GitHub. It re-observes on a schedule, reduces the
// report to a stable fingerprint, and states what changed between two
// observations. C17: a value that could not be observed is recorded as
// "unobserved", never silently collapsed into "absent".

import type { GithubInstallationReport } from "./github-inspect.functions";

export const WATCH_INTERVAL_MIN = 15;
export const WATCH_INTERVAL_MAX = 10080;
export const WATCH_INTERVAL_DEFAULT = 360;

export interface InstallationFingerprint {
  accountLogin: string;
  installationId: number;
  appSlug: string;
  repositorySelection: "all" | "selected" | "unknown";
  repositoryCount: number;
  repositories: string[];
  permissions: string[];
  repositoriesEnumerable: boolean;
}

export interface WatchFingerprint {
  status: GithubInstallationReport["status"];
  focusAccount: string;
  focusFound: boolean;
  viewerLogin: string | null;
  organisations: string[];
  installations: InstallationFingerprint[];
  observedAt: string;
}

export type WatchChangeKind =
  | "auth-status"
  | "viewer-identity"
  | "installation-added"
  | "installation-removed"
  | "repository-selection"
  | "repository-membership"
  | "permissions"
  | "organisations";

export type WatchSeverity = "critical" | "attention" | "advisory";

export interface WatchChange {
  kind: WatchChangeKind;
  severity: WatchSeverity;
  title: string;
  detail: string;
  previousValue: string | null;
  currentValue: string | null;
}

/** Reduce a full report to the fields worth watching. Stable ordering. */
export function fingerprintReport(report: GithubInstallationReport): WatchFingerprint {
  return {
    status: report.status,
    focusAccount: report.focusAccount,
    focusFound: report.focusFound,
    viewerLogin: report.viewer?.login ?? null,
    organisations: [...report.organisations.map((o) => o.login)].sort(),
    installations: [...report.installations]
      .map((inst) => ({
        accountLogin: inst.accountLogin,
        installationId: inst.id,
        appSlug: inst.appSlug,
        repositorySelection: inst.repositorySelection,
        repositoryCount: inst.repositories.length,
        repositories: [...inst.repositories.map((r) => r.fullName)].sort(),
        permissions: [...inst.permissions.map((p) => `${p.scope}:${p.level}`)].sort(),
        repositoriesEnumerable: inst.repositoriesEnumerable,
      }))
      .sort((a, b) => a.accountLogin.localeCompare(b.accountLogin)),
    observedAt: report.observedAt,
  };
}

function listDiff(previous: string[], next: string[]): { added: string[]; removed: string[] } {
  const prev = new Set(previous);
  const cur = new Set(next);
  return {
    added: next.filter((v) => !prev.has(v)),
    removed: previous.filter((v) => !cur.has(v)),
  };
}

function summarise(values: string[], limit = 6): string {
  if (values.length <= limit) return values.join(", ");
  return `${values.slice(0, limit).join(", ")} and ${values.length - limit} more`;
}

/**
 * Compare two fingerprints. Returns the changes worth notifying a human about.
 * An empty array means "observed, and materially identical" — not "unobserved".
 */
export function diffFingerprints(
  previous: WatchFingerprint | null,
  next: WatchFingerprint,
): WatchChange[] {
  if (!previous) return [];
  const changes: WatchChange[] = [];

  if (previous.status !== next.status) {
    changes.push({
      kind: "auth-status",
      severity: next.status === "ok" ? "attention" : "critical",
      title: `App authentication status changed to “${next.status}”`,
      detail:
        next.status === "ok"
          ? "The inspector can reach GitHub again through the linked connection."
          : "The inspector could no longer observe GitHub the way it previously could. This may be a revoked connection, a removed installation, or a provider outage — the interface alone cannot distinguish these.",
      previousValue: previous.status,
      currentValue: next.status,
    });
  }

  if (previous.viewerLogin !== next.viewerLogin) {
    changes.push({
      kind: "viewer-identity",
      severity: "critical",
      title: "Authenticated GitHub identity changed",
      detail:
        "The account the connection authenticates as is not the account observed last time. Repository access may now be scoped differently.",
      previousValue: previous.viewerLogin ?? "unobserved",
      currentValue: next.viewerLogin ?? "unobserved",
    });
  }

  const orgs = listDiff(previous.organisations, next.organisations);
  if (orgs.added.length || orgs.removed.length) {
    changes.push({
      kind: "organisations",
      severity: "advisory",
      title: "Visible organisations changed",
      detail: [
        orgs.added.length ? `Now visible: ${summarise(orgs.added)}.` : null,
        orgs.removed.length ? `No longer visible: ${summarise(orgs.removed)}.` : null,
      ]
        .filter(Boolean)
        .join(" "),
      previousValue: previous.organisations.join(", ") || "none observed",
      currentValue: next.organisations.join(", ") || "none observed",
    });
  }

  const prevByAccount = new Map(previous.installations.map((i) => [i.accountLogin, i]));
  const nextByAccount = new Map(next.installations.map((i) => [i.accountLogin, i]));

  for (const [account, inst] of nextByAccount) {
    if (!prevByAccount.has(account)) {
      changes.push({
        kind: "installation-added",
        severity: "attention",
        title: `New app installation observed on ${account}`,
        detail: `The ${inst.appSlug} app is now installed on ${account} with ${inst.repositorySelection} repository access.`,
        previousValue: null,
        currentValue: `${inst.appSlug} @ ${account}`,
      });
    }
  }

  for (const [account, inst] of prevByAccount) {
    if (!nextByAccount.has(account)) {
      changes.push({
        kind: "installation-removed",
        severity: "critical",
        title: `App installation on ${account} is no longer visible`,
        detail:
          "The installation previously observed on this account did not appear in this observation. It may have been uninstalled, or it may simply no longer be visible through this connection.",
        previousValue: `${inst.appSlug} @ ${account}`,
        currentValue: null,
      });
      continue;
    }
    const now = nextByAccount.get(account)!;

    if (inst.repositorySelection !== now.repositorySelection) {
      changes.push({
        kind: "repository-selection",
        severity: "critical",
        title: `Repository access on ${account} changed to “${now.repositorySelection}”`,
        detail:
          now.repositorySelection === "all"
            ? "The installation now covers every repository on this account."
            : "The installation is now limited to a chosen set of repositories.",
        previousValue: inst.repositorySelection,
        currentValue: now.repositorySelection,
      });
    }

    const repos = listDiff(inst.repositories, now.repositories);
    if (repos.added.length || repos.removed.length) {
      changes.push({
        kind: "repository-membership",
        severity: repos.removed.length ? "critical" : "attention",
        title: `Repository selection on ${account} changed`,
        detail: [
          repos.added.length ? `Added: ${summarise(repos.added)}.` : null,
          repos.removed.length ? `Removed: ${summarise(repos.removed)}.` : null,
          !now.repositoriesEnumerable
            ? "Note: repositories were not fully enumerable in this observation, so this list may be incomplete."
            : null,
        ]
          .filter(Boolean)
          .join(" "),
        previousValue: `${inst.repositories.length} repositories`,
        currentValue: `${now.repositories.length} repositories`,
      });
    }

    const perms = listDiff(inst.permissions, now.permissions);
    if (perms.added.length || perms.removed.length) {
      changes.push({
        kind: "permissions",
        severity: perms.removed.length ? "critical" : "attention",
        title: `App permissions on ${account} changed`,
        detail: [
          perms.added.length ? `Granted: ${summarise(perms.added)}.` : null,
          perms.removed.length ? `Withdrawn: ${summarise(perms.removed)}.` : null,
        ]
          .filter(Boolean)
          .join(" "),
        previousValue: inst.permissions.join(", ") || "none observed",
        currentValue: now.permissions.join(", ") || "none observed",
      });
    }
  }

  return changes;
}

export function clampInterval(minutes: unknown): number {
  const n = Math.round(Number(minutes));
  if (!Number.isFinite(n)) return WATCH_INTERVAL_DEFAULT;
  return Math.min(WATCH_INTERVAL_MAX, Math.max(WATCH_INTERVAL_MIN, n));
}

/** Is a schedule due, given its last run and interval? */
export function isDue(
  schedule: { enabled: boolean; interval_minutes: number; last_run_at: string | null },
  now: number = Date.now(),
): boolean {
  if (!schedule.enabled) return false;
  if (!schedule.last_run_at) return true;
  return now - new Date(schedule.last_run_at).getTime() >= schedule.interval_minutes * 60_000;
}
