// Software Hub — GitHub installation inspector (read-only).
//
// Strictly observational by construction: every request below is a GET through
// the Lovable connector gateway. Nothing here creates, mutates or deletes a
// repository, an installation, a setting or a connector. If the GitHub
// connection is not linked to this project, the inspector reports that as a
// typed absence rather than guessing.

const GATEWAY_URL = "https://connector-gateway.lovable.dev/github";

export type InspectorStatus = "ok" | "not-linked" | "unauthorised" | "error";

export interface ProbeResult {
  /** REST path attempted, exactly as sent. */
  path: string;
  /** What the probe is trying to observe, in plain language. */
  purpose: string;
  status: number | null;
  ok: boolean;
  /** Sanitized provider failure; credential-bearing bodies are never returned. */
  error: string | null;
}

export interface ViewerIdentity {
  login: string;
  type: string;
  id: number;
  name: string | null;
}

export interface InstallationSummary {
  id: number;
  appSlug: string;
  accountLogin: string;
  accountType: string;
  repositorySelection: "all" | "selected" | "unknown";
  permissions: { scope: string; level: string }[];
  events: string[];
  /** Repositories visible through this installation, when enumerable. */
  repositories: { fullName: string; private: boolean; archived: boolean }[];
  /** True when the installation is present but exposes zero enumerable repos. */
  repositoriesEnumerable: boolean;
}

export interface OrganisationSummary {
  login: string;
  id: number;
  description: string | null;
}

export interface GithubInstallationReport {
  status: InspectorStatus;
  /** Human-readable statement of why the report is in this state. */
  statement: string;
  observedAt: string;
  viewer: ViewerIdentity | null;
  organisations: OrganisationSummary[];
  installations: InstallationSummary[];
  /** The installation this inspection was focused on, if found. */
  focusAccount: string;
  focusFound: boolean;
  probes: ProbeResult[];
}

function headers(connectionKey: string): Record<string, string> {
  return {
    Accept: "application/vnd.github+json",
    Authorization: `Bearer ${process.env["LOVABLE_API_KEY"]}`,
    "X-Connection-Api-Key": connectionKey,
  };
}

async function probe<T>(
  path: string,
  purpose: string,
  connectionKey: string,
  probes: ProbeResult[],
): Promise<T | null> {
  try {
    const res = await fetch(`${GATEWAY_URL}/${path}`, { method: "GET", headers: headers(connectionKey) });
    if (!res.ok) {
      await res.body?.cancel();
      probes.push({ path, purpose, status: res.status, ok: false, error: `GitHub connector refused HTTP ${res.status}; provider body withheld.` });
      return null;
    }
    probes.push({ path, purpose, status: res.status, ok: true, error: null });
    return (await res.json()) as T;
  } catch (e) {
    probes.push({ path, purpose, status: null, ok: false, error: "GitHub connector request unavailable; no fallback attempted." });
    return null;
  }
}

interface RawInstallation {
  id: number;
  app_slug?: string;
  account?: { login?: string; type?: string };
  repository_selection?: string;
  permissions?: Record<string, string>;
  events?: string[];
}

interface RawRepo {
  full_name: string;
  private: boolean;
  archived?: boolean;
}

/**
 * Observe the GitHub app installation surface without changing anything.
 *
 * `focusAccount` names the installation account the caller cares about (for
 * Atlas that is the Home Trades Co director account); every other visible
 * installation is still reported, because hiding them would hide the answer.
 */
export async function inspectGithubInstallations(
  focusAccount: string,
): Promise<GithubInstallationReport> {
  const observedAt = new Date().toISOString();
  const probes: ProbeResult[] = [];
  const empty = {
    observedAt,
    viewer: null,
    organisations: [],
    installations: [],
    focusAccount,
    focusFound: false,
    probes,
  };

  const connectionKey = process.env["GITHUB_API_KEY"];
  if (!connectionKey || !process.env["LOVABLE_API_KEY"]) {
    return {
      ...empty,
      status: "not-linked",
      statement:
        "No GitHub connection is linked to this project, so nothing can be observed. This is an absence of interface, not an absence of installations — the inspector makes no claim about what exists on GitHub.",
    };
  }

  const viewerRaw = await probe<{ login: string; type: string; id: number; name: string | null }>(
    "user",
    "Identify which GitHub account this project's token authenticates as.",
    connectionKey,
    probes,
  );

  if (!viewerRaw) {
    const first = probes[0];
    return {
      ...empty,
      status: first?.status === 401 || first?.status === 403 ? "unauthorised" : "error",
      statement:
        "The connection is linked but GitHub refused the identity probe. The provider status is reported below; no retry against the GitHub API was attempted.",
    };
  }

  const viewer: ViewerIdentity = {
    login: viewerRaw.login,
    type: viewerRaw.type,
    id: viewerRaw.id,
    name: viewerRaw.name ?? null,
  };

  const orgsRaw =
    (await probe<{ login: string; id: number; description: string | null }[]>(
      "user/orgs?per_page=100",
      "List organisations this token can see.",
      connectionKey,
      probes,
    )) ?? [];

  const installsRaw = await probe<{ installations?: RawInstallation[] }>(
    "user/installations?per_page=100",
    "List GitHub App installations visible to this token.",
    connectionKey,
    probes,
  );

  const installations: InstallationSummary[] = [];
  for (const raw of installsRaw?.installations ?? []) {
    const repos = await probe<{ repositories?: RawRepo[] }>(
      `user/installations/${raw.id}/repositories?per_page=100`,
      `Enumerate repositories granted to installation ${raw.id}.`,
      connectionKey,
      probes,
    );
    const list = repos?.repositories ?? [];
    installations.push({
      id: raw.id,
      appSlug: raw.app_slug ?? "unknown",
      accountLogin: raw.account?.login ?? "unknown",
      accountType: raw.account?.type ?? "unknown",
      repositorySelection:
        raw.repository_selection === "all" || raw.repository_selection === "selected"
          ? raw.repository_selection
          : "unknown",
      permissions: Object.entries(raw.permissions ?? {}).map(([scope, level]) => ({ scope, level })),
      events: raw.events ?? [],
      repositories: list.map((r) => ({
        fullName: r.full_name,
        private: r.private,
        archived: Boolean(r.archived),
      })),
      repositoriesEnumerable: repos !== null && list.length > 0,
    });
  }

  const focusFound = installations.some(
    (i) => i.accountLogin.toLowerCase() === focusAccount.toLowerCase(),
  );

  return {
    status: "ok",
    statement: focusFound
      ? `Installation for ${focusAccount} is visible to this token. Repository access below is what GitHub reports, not what was requested.`
      : `No installation for ${focusAccount} is visible to this token. That is an observation about visibility, not proof of absence — a token scoped elsewhere would see nothing either.`,
    observedAt,
    viewer,
    organisations: orgsRaw.map((o) => ({ login: o.login, id: o.id, description: o.description ?? null })),
    installations,
    focusAccount,
    focusFound,
    probes,
  };
}
