// Audit trail — server-only shaping over the audit substrates.
// Pure over its inputs so the classification rules are testable.

export interface AuditEventRow {
  id: string;
  name: string;
  pillar: string;
  occurred_at: string;
  cell_kind: string | null;
  cell_id: string | null;
  actor_user_id: string | null;
}

export interface AuditGatewayRequestRow {
  id: string;
  request_id: string | null;
  method: string | null;
  path: string | null;
  verb: string | null;
  subject_kind: string | null;
  allowed: boolean | null;
  status_code: number | null;
  refusal_reason: string | null;
  refusal_stage: string | null;
  created_at: string;
}

export interface AuditGrantRow {
  id: string;
  verb: string;
  subject_kind: string;
  scope: unknown;
  granted_by: string | null;
  expires_at: string | null;
  revoked_at: string | null;
  created_at: string;
}

export interface AuditPermissionCheckRow {
  id: string;
  actor_id: string | null;
  actor_type: string | null;
  permission_key: string;
  entity_type: string | null;
  entity_id: string | null;
  allowed: boolean | null;
  reason: string | null;
  checked_at: string;
}

export type AuditAccessKind = "read" | "write";

export interface AuditAccessEntry {
  id: string;
  kind: AuditAccessKind;
  label: string;
  detail: string;
  source: "event" | "gateway";
  at: string;
  /** Real objects this row names, so the drawer can travel to them. */
  subjectKind?: string | null;
  pillar?: string | null;
}

export interface AuditGrantEntry {
  id: string;
  verb: string;
  subjectKind: string;
  state: "active" | "revoked" | "expired";
  detail: string;
  at: string;
}

export interface AuditDenialEntry {
  id: string;
  label: string;
  reason: string;
  stage: string;
  source: "gateway" | "permission";
  at: string;
  subjectKind?: string | null;
  entityType?: string | null;
}

export interface AuditTrail {
  capturedAt: string;
  sinceHours: number;
  access: AuditAccessEntry[];
  grants: AuditGrantEntry[];
  denials: AuditDenialEntry[];
  counts: { reads: number; writes: number; grants: number; denials: number };
}

/** Event names that describe an observation rather than a change. */
const READ_SUFFIXES = [
  ".viewed",
  ".read",
  ".opened",
  ".exported",
  ".fetched",
  ".searched",
  ".queried",
  ".inspected",
];

export function classifyEvent(name: string): AuditAccessKind {
  return READ_SUFFIXES.some((s) => name.endsWith(s)) ? "read" : "write";
}

function matchesScope(value: string | null | undefined, scope: string[]) {
  if (!value) return false;
  return scope.some((s) => value === s || value.startsWith(`${s}.`));
}

export function buildAuditTrail(
  input: {
    events: AuditEventRow[];
    requests: AuditGatewayRequestRow[];
    grants: AuditGrantRow[];
    checks: AuditPermissionCheckRow[];
  },
  scope: { prefixes: string[]; domains: string[]; subjects: string[] },
  sinceHours: number,
  limit: number,
  now: Date = new Date(),
): AuditTrail {
  const cutoff = now.getTime() - sinceHours * 3_600_000;
  const fresh = (iso: string) => {
    const t = Date.parse(iso);
    return !Number.isNaN(t) && t >= cutoff;
  };

  const access: AuditAccessEntry[] = [];

  for (const e of input.events) {
    if (!fresh(e.occurred_at)) continue;
    const prefixOk =
      scope.prefixes.length === 0 || scope.prefixes.some((p) => e.name.startsWith(p));
    if (!prefixOk) continue;
    access.push({
      id: `event:${e.id}`,
      kind: classifyEvent(e.name),
      label: e.name,
      detail: [e.pillar, e.cell_kind, e.cell_id].filter(Boolean).join(" · "),
      source: "event",
      at: e.occurred_at,
      subjectKind: e.cell_kind ?? null,
      pillar: e.pillar ?? null,
    });
  }

  for (const r of input.requests) {
    if (!fresh(r.created_at)) continue;
    if (r.allowed === false) continue;
    if (!matchesScope(r.subject_kind, scope.subjects)) continue;
    access.push({
      id: `gw:${r.id}`,
      kind: (r.verb ?? "read").toLowerCase() === "read" ? "read" : "write",
      label: `${r.method ?? "GET"} ${r.path ?? "/"}`,
      detail: ["gateway", r.subject_kind, r.status_code ? `HTTP ${r.status_code}` : null]
        .filter(Boolean)
        .join(" · "),
      source: "gateway",
      at: r.created_at,
      subjectKind: r.subject_kind ?? null,
      pillar: null,
    });
  }

  access.sort((a, b) => b.at.localeCompare(a.at));

  const grants: AuditGrantEntry[] = input.grants
    .filter((g) => matchesScope(g.subject_kind, scope.subjects))
    .map((g) => {
      const expired = !!g.expires_at && Date.parse(g.expires_at) < now.getTime();
      const state: AuditGrantEntry["state"] = g.revoked_at
        ? "revoked"
        : expired
          ? "expired"
          : "active";
      return {
        id: g.id,
        verb: g.verb,
        subjectKind: g.subject_kind,
        state,
        detail:
          state === "revoked"
            ? `revoked ${g.revoked_at}`
            : g.expires_at
              ? `expires ${g.expires_at}`
              : "no expiry declared",
        at: g.created_at,
      };
    })
    .sort((a, b) => b.at.localeCompare(a.at));

  const denials: AuditDenialEntry[] = [];

  for (const r of input.requests) {
    if (!fresh(r.created_at)) continue;
    if (r.allowed !== false) continue;
    if (!matchesScope(r.subject_kind, scope.subjects)) continue;
    denials.push({
      id: `gw:${r.id}`,
      label: `${r.method ?? "GET"} ${r.path ?? "/"}`,
      reason: r.refusal_reason ?? "refused",
      stage: r.refusal_stage ?? "gateway",
      source: "gateway",
      at: r.created_at,
      subjectKind: r.subject_kind ?? null,
      entityType: null,
    });
  }

  for (const c of input.checks) {
    if (!fresh(c.checked_at)) continue;
    if (c.allowed !== false) continue;
    const relevant =
      matchesScope(c.entity_type, scope.subjects) ||
      scope.subjects.some((s) => c.permission_key.startsWith(`${s}.`));
    if (!relevant) continue;
    denials.push({
      id: `perm:${c.id}`,
      label: c.permission_key,
      reason: c.reason ?? "denied",
      stage: c.actor_type ? `permission · ${c.actor_type}` : "permission",
      source: "permission",
      at: c.checked_at,
      subjectKind: null,
      entityType: c.entity_type ?? null,
    });
  }

  denials.sort((a, b) => b.at.localeCompare(a.at));

  return {
    capturedAt: now.toISOString(),
    sinceHours,
    access: access.slice(0, limit),
    grants: grants.slice(0, limit),
    denials: denials.slice(0, limit),
    counts: {
      reads: access.filter((a) => a.kind === "read").length,
      writes: access.filter((a) => a.kind === "write").length,
      grants: grants.filter((g) => g.state === "active").length,
      denials: denials.length,
    },
  };
}
