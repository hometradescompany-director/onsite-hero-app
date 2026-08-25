// Software Hub — automated configuration checks for the GitHub inspector.
//
// These checks are *observational inferences*, not verdicts. Each one states
// what was observed, what it likely means, and what it cannot know (C17: an
// absence of interface is never reported as an absence of installation).
// Nothing here mutates anything; it reads a report and returns findings.

import type {
  GithubInstallationReport,
  InstallationSummary,
} from "./github-inspect.functions";

export type CheckSeverity = "blocking" | "attention" | "advisory" | "clear";

export interface CheckFinding {
  id: string;
  title: string;
  severity: CheckSeverity;
  /** What was actually observed, stated without interpretation. */
  observed: string;
  /** The likely reading of that observation. */
  inference: string;
  /** What this check cannot determine from the available interface. */
  limit: string | null;
  /** Suggested next action for a human — never performed automatically. */
  remedy: string | null;
}

export interface DiagnosticsSummary {
  findings: CheckFinding[];
  counts: Record<CheckSeverity, number>;
  /** Worst severity present, or "clear" when nothing was raised. */
  headline: CheckSeverity;
  statement: string;
  /** True when the report carried no interface at all, so checks are unrunnable. */
  inconclusive: boolean;
}

/** Permissions an inspector-grade installation is expected to carry. */
const EXPECTED_PERMISSIONS: { scope: string; why: string }[] = [
  { scope: "metadata", why: "enumerate repositories and installation shape" },
  { scope: "contents", why: "read repository contents and branches" },
  { scope: "pull_requests", why: "observe the frozen pull requests" },
];

const READ_LEVELS = new Set(["read", "write", "admin"]);

function severityRank(s: CheckSeverity): number {
  return { blocking: 3, attention: 2, advisory: 1, clear: 0 }[s];
}

function checkInstallation(inst: InstallationSummary, focusAccount: string): CheckFinding[] {
  const out: CheckFinding[] = [];
  const scope = `${inst.accountLogin}`;

  // Empty or unenumerable repository selection.
  if (inst.repositorySelection === "selected" && inst.repositories.length === 0) {
    out.push({
      id: `repo-selection-empty:${scope}`,
      title: `Selected-repository install on ${scope} exposes no repositories`,
      severity: "blocking",
      observed: `repository_selection is "selected" and the installation enumerates 0 repositories.`,
      inference:
        "The app is installed but no repository was ticked during installation, so every repository call will 404 even though auth succeeds.",
      limit: inst.repositoriesEnumerable
        ? null
        : "Repository enumeration itself failed, so an empty list may reflect a refused probe rather than an empty selection.",
      remedy: `Open the app installation settings for ${scope} and either select the repositories explicitly or switch to all repositories.`,
    });
  } else if (inst.repositorySelection === "unknown") {
    out.push({
      id: `repo-selection-unknown:${scope}`,
      title: `Repository selection on ${scope} could not be read`,
      severity: "advisory",
      observed: "The installation payload did not carry a repository_selection value.",
      inference: "The field was not returned; the selection state is unknown rather than empty.",
      limit: "No claim is made about which repositories are actually reachable.",
      remedy: "Re-observe; if it persists the connector token may lack installation metadata scope.",
    });
  }

  if (inst.repositorySelection === "all" && inst.repositories.length === 0) {
    out.push({
      id: `repo-all-empty:${scope}`,
      title: `All-repositories install on ${scope} still lists nothing`,
      severity: "attention",
      observed: `repository_selection is "all" but 0 repositories were enumerated.`,
      inference:
        "Either the account genuinely owns no repositories reachable by this app, or the enumeration call was refused.",
      limit: "Cannot distinguish an empty account from a refused enumeration through this interface.",
      remedy: "Check the probe log below for the installation repositories call and its status.",
    });
  }

  // Missing permissions.
  const held = new Map(inst.permissions.map((p) => [p.scope, p.level]));
  const missing = EXPECTED_PERMISSIONS.filter((e) => !READ_LEVELS.has(held.get(e.scope) ?? ""));
  if (missing.length > 0) {
    out.push({
      id: `permissions-missing:${scope}`,
      title: `Installation on ${scope} is missing ${missing.length} expected permission${missing.length === 1 ? "" : "s"}`,
      severity: missing.some((m) => m.scope === "metadata") ? "blocking" : "attention",
      observed: `Granted scopes: ${inst.permissions.length > 0 ? inst.permissions.map((p) => `${p.scope}:${p.level}`).join(", ") : "none reported"}. Absent: ${missing.map((m) => m.scope).join(", ")}.`,
      inference: `Calls needing ${missing.map((m) => m.why).join("; ")} will be refused regardless of installation state.`,
      limit: "Permission payloads reflect what the app requested and was granted, not what a specific call will return.",
      remedy: "Update the GitHub App's permissions, then accept the pending permission request on the installation.",
    });
  }

  // Archived-only visibility.
  if (inst.repositories.length > 0 && inst.repositories.every((r) => r.archived)) {
    out.push({
      id: `repos-all-archived:${scope}`,
      title: `Every repository visible on ${scope} is archived`,
      severity: "attention",
      observed: `${inst.repositories.length} repositories enumerated, all archived.`,
      inference: "Writes and pull request activity would be rejected by GitHub on all of them.",
      limit: null,
      remedy: "Confirm the active repository is included in this installation's selection.",
    });
  }

  // Wrong-org scope signal: personal-account install when a focus account was named.
  if (inst.accountType === "User" && inst.accountLogin !== focusAccount) {
    out.push({
      id: `scope-personal:${scope}`,
      title: `Installation sits on personal account ${scope}, not the focus account`,
      severity: "advisory",
      observed: `account_type is "User" and account login is "${inst.accountLogin}"; focus account is "${focusAccount}".`,
      inference:
        "Repositories that live under an organisation will not be reachable through a personal-account installation.",
      limit: "A personal installation is not wrong in itself — only wrong if the target repositories are org-owned.",
      remedy: "Install the app on the owning organisation as well, or transfer the repositories.",
    });
  }

  return out;
}

/**
 * Run the configuration checks over an inspection report.
 * Pure and read-only; safe to call on the client.
 */
export function runGithubDiagnostics(report: GithubInstallationReport): DiagnosticsSummary {
  const findings: CheckFinding[] = [];
  const inconclusive = report.status !== "ok";

  if (inconclusive) {
    findings.push({
      id: "no-interface",
      title: "Checks could not run — no usable interface",
      severity: report.status === "not-linked" ? "blocking" : "attention",
      observed: `Inspector status is "${report.status}". ${report.statement}`,
      inference:
        "Nothing can be concluded about installations, scopes or repository selection from this report.",
      limit: "This is an absence of interface, not evidence that installations are missing or misconfigured.",
      remedy:
        report.status === "not-linked"
          ? "Link the GitHub connection to this project, then re-observe."
          : "Inspect the probe log below for the refusing call and its status code.",
    });
    return summarise(findings, inconclusive);
  }

  // Org scope: focus account not found among installations.
  if (!report.focusFound) {
    const visible = report.installations.map((i) => i.accountLogin);
    findings.push({
      id: "focus-not-installed",
      title: `No installation found on the focus account "${report.focusAccount}"`,
      severity: "blocking",
      observed:
        visible.length > 0
          ? `${visible.length} installation(s) visible on: ${visible.join(", ")}.`
          : "No installations were visible at all through this token.",
      inference:
        "Calls scoped to the focus account will fail because the app is not installed there, or the token cannot see that installation.",
      limit:
        "This token only sees installations it is entitled to. An installation may exist and remain invisible here.",
      remedy: `Install the app on ${report.focusAccount}, or authenticate with a token entitled to see that installation.`,
    });
  }

  // Org scope: organisations visible but no installation on any of them.
  const orgLogins = new Set(report.organisations.map((o) => o.login.toLowerCase()));
  const installedOrgs = report.installations
    .filter((i) => i.accountType === "Organization")
    .map((i) => i.accountLogin.toLowerCase());
  const orgsWithoutInstall = [...orgLogins].filter((o) => !installedOrgs.includes(o));
  if (orgLogins.size > 0 && orgsWithoutInstall.length > 0) {
    findings.push({
      id: "org-scope-gap",
      title: `${orgsWithoutInstall.length} visible organisation${orgsWithoutInstall.length === 1 ? " has" : "s have"} no installation`,
      severity: installedOrgs.length === 0 ? "attention" : "advisory",
      observed: `Organisations visible: ${[...orgLogins].join(", ")}. Installed on: ${installedOrgs.length > 0 ? installedOrgs.join(", ") : "none"}.`,
      inference:
        "Repositories owned by those organisations are outside the app's reach even though the identity can see the org.",
      limit: "Org membership visibility does not imply entitlement to install.",
      remedy: `Install the app at organisation level for: ${orgsWithoutInstall.join(", ")}.`,
    });
  }

  if (report.installations.length === 0) {
    findings.push({
      id: "no-installations",
      title: "Authenticated, but no installations are visible",
      severity: "blocking",
      observed: "The identity probe succeeded and zero installations were returned.",
      inference: "The token authenticates but is not attached to any app installation.",
      limit: "Installations outside this token's entitlement would not appear here.",
      remedy: "Install the GitHub App on the target account, then re-observe.",
    });
  }

  for (const inst of report.installations) {
    findings.push(...checkInstallation(inst, report.focusAccount));
  }

  return summarise(findings, inconclusive);
}

function summarise(findings: CheckFinding[], inconclusive: boolean): DiagnosticsSummary {
  const counts: Record<CheckSeverity, number> = {
    blocking: 0,
    attention: 0,
    advisory: 0,
    clear: 0,
  };
  for (const f of findings) counts[f.severity] += 1;

  const headline = findings.reduce<CheckSeverity>(
    (worst, f) => (severityRank(f.severity) > severityRank(worst) ? f.severity : worst),
    "clear",
  );

  const statement =
    findings.length === 0
      ? "No misconfiguration signals detected in what could be observed. This is not a guarantee of correct configuration — only that nothing observable contradicted it."
      : `${findings.length} signal${findings.length === 1 ? "" : "s"} raised: ${counts.blocking} blocking, ${counts.attention} needing attention, ${counts.advisory} advisory. Each states its own limits; none of them changed anything.`;

  return { findings, counts, headline, statement, inconclusive };
}
