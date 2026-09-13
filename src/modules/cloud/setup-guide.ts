// Atlas Cloud — setup guidance. Pure logic, no I/O, fully testable.
//
// The console must never leave an operator wondering what to do next. Given the
// posture of an integration, exactly one next action is derived, plus the
// ordered checklist that action sits inside.

import type { CloudIntegrationView, CloudServiceKey } from "./types";

export type SetupStepState = "done" | "current" | "blocked" | "pending";

export type NextActionKind =
  | "enable_apis"          // human work in the Google Cloud Console
  | "supply_credentials"   // a required secret is absent
  | "enable_integration"   // configuration complete, switch still off
  | "run_test"             // never proven to work
  | "fix_failure"          // last test failed
  | "none";                // healthy

export interface SetupStep {
  id: string;
  label: string;
  detail: string;
  state: SetupStepState;
  /** True when only a human in a provider console can complete it. */
  manual: boolean;
}

export interface NextAction {
  kind: NextActionKind;
  label: string;
  detail: string;
  /** Rendered with urgency: a failure outranks unfinished setup. */
  severity: "critical" | "action" | "info" | "ok";
}

export interface IntegrationGuidance {
  key: CloudServiceKey;
  name: string;
  /** 0..1 across the whole checklist, not just credentials. */
  percent: number;
  nextAction: NextAction;
  steps: SetupStep[];
  missingSecrets: string[];
}

const SEVERITY_ORDER: Record<NextAction["severity"], number> = {
  critical: 0,
  action: 1,
  info: 2,
  ok: 3,
};

function stepStates(...flags: boolean[]): SetupStepState[] {
  // The first incomplete step is the current one; the rest wait their turn.
  let foundCurrent = false;
  return flags.map((done) => {
    if (done) return "done";
    if (!foundCurrent) {
      foundCurrent = true;
      return "current";
    }
    return "pending";
  });
}

/** One integration's guided path, derived entirely from its posture. */
export function guideIntegration(view: CloudIntegrationView): IntegrationGuidance {
  const def = view.definition;
  const missingSecrets = view.envStatus.filter((e) => e.required && !e.present).map((e) => e.name);
  // A fully present connector-gateway set satisfies credentials just as the
  // service-account path does; the operator must not be asked for a key they
  // do not need.
  const gateway = def.gatewayEnvVars ?? [];
  const viaGateway =
    gateway.length > 0 &&
    gateway.every((name) => view.envStatus.find((e) => e.name === name)?.present);
  const credentialsReady = missingSecrets.length === 0 || viaGateway;
  const enabled = Boolean(view.row?.enabled);
  const proven = Boolean(view.row?.last_success_at);
  const failing = Boolean(view.row?.last_error) && !proven;

  // The APIs step cannot be observed directly; credentials arriving is the
  // earliest honest evidence that the operator has been through the console.
  const apisAcknowledged = credentialsReady;
  const states = stepStates(apisAcknowledged, credentialsReady, enabled, proven);

  const steps: SetupStep[] = [
    {
      id: "apis",
      label: `Enable ${def.requiredApis.length} Google Cloud API(s)`,
      detail: def.requiredApis.map((a) => a.label).join(", ") || "No provider APIs required.",
      state: states[0] ?? "pending",
      manual: true,
    },
    {
      id: "credentials",
      label: credentialsReady ? "Credentials present" : `Supply ${missingSecrets.length} secret(s)`,
      detail: viaGateway
        ? "Satisfied through the linked Lovable connector; no service-account key is required. Values are never read by this console."
        : credentialsReady
          ? `${def.requiredEnvVars.length} required value(s) detected. Values are never read by this console.`
          : `Missing: ${missingSecrets.join(", ")}.`,
      state: states[1] ?? "pending",
      manual: true,
    },
    {
      id: "enable",
      label: "Switch the integration on in Atlas",
      detail: credentialsReady
        ? "Enabling is a recorded human act; nothing calls the provider until it happens."
        : "Blocked until every required secret is present.",
      state: credentialsReady ? (states[2] ?? "pending") : "blocked",
      manual: false,
    },
    {
      id: "test",
      label: failing ? "Fix the failing connection test" : "Prove the connection with a test",
      detail: failing
        ? String(view.row?.last_error ?? "The last test failed.")
        : "The smallest safe call for this service. Recorded either way.",
      state: failing ? "blocked" : enabled ? (states[3] ?? "pending") : "pending",
      manual: false,
    },
  ];

  const done = steps.filter((s) => s.state === "done").length;
  const percent = done / steps.length;

  let nextAction: NextAction;
  if (failing) {
    nextAction = {
      kind: "fix_failure",
      label: `Fix ${def.name}`,
      detail: String(view.row?.last_error ?? "The last connection test failed."),
      severity: "critical",
    };
  } else if (!credentialsReady) {
    nextAction = {
      kind: missingSecrets.length === def.requiredEnvVars.length ? "enable_apis" : "supply_credentials",
      label: `Add ${missingSecrets.length} secret(s) for ${def.name}`,
      detail: `${missingSecrets.join(", ")} — set these as Atlas secrets after completing the console steps below.`,
      severity: "action",
    };
  } else if (!enabled) {
    nextAction = {
      kind: "enable_integration",
      label: `Switch ${def.name} on`,
      detail: "Configuration is complete. Enabling records a human decision and unlocks governed calls.",
      severity: "action",
    };
  } else if (!proven) {
    nextAction = {
      kind: "run_test",
      label: `Test ${def.name}`,
      detail: "Enabled but never proven. Run the connection test to confirm credentials and permissions.",
      severity: "info",
    };
  } else {
    nextAction = {
      kind: "none",
      label: `${def.name} is ready`,
      detail: `Last proven ${view.row?.last_success_at ?? "recently"}.`,
      severity: "ok",
    };
  }

  return { key: def.key, name: def.name, percent, nextAction, steps, missingSecrets: viaGateway ? [] : missingSecrets };
}

/** The whole estate, most urgent first. Ties keep manifest order. */
export function guidanceQueue(views: CloudIntegrationView[]): IntegrationGuidance[] {
  return views
    .map((v, index) => ({ g: guideIntegration(v), index }))
    .sort((a, b) => {
      const s = SEVERITY_ORDER[a.g.nextAction.severity] - SEVERITY_ORDER[b.g.nextAction.severity];
      return s !== 0 ? s : a.index - b.index;
    })
    .map((x) => x.g);
}

export interface SetupReadiness {
  ready: number;
  total: number;
  percent: number;
  blocked: number;
  awaitingCredentials: number;
}

export function overallReadiness(views: CloudIntegrationView[]): SetupReadiness {
  const guides = views.map(guideIntegration);
  const total = guides.length;
  const ready = guides.filter((g) => g.nextAction.kind === "none").length;
  const blocked = guides.filter((g) => g.nextAction.severity === "critical").length;
  const awaitingCredentials = guides.filter((g) => g.missingSecrets.length > 0).length;
  const percent = total === 0 ? 0 : guides.reduce((n, g) => n + g.percent, 0) / total;
  return { ready, total, percent, blocked, awaitingCredentials };
}

/** Every distinct secret Atlas is still waiting for, across all integrations. */
export function outstandingSecrets(views: CloudIntegrationView[]): { name: string; neededBy: string[] }[] {
  const map = new Map<string, string[]>();
  for (const v of views) {
    for (const name of guideIntegration(v).missingSecrets) {
      map.set(name, [...(map.get(name) ?? []), v.definition.name]);
    }
  }
  return [...map.entries()]
    .map(([name, neededBy]) => ({ name, neededBy }))
    .sort((a, b) => b.neededBy.length - a.neededBy.length || a.name.localeCompare(b.name));
}
