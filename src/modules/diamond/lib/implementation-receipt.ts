// RC-DIAMOND-001 — bounded implementation receipt.
//
// Tracked the same way as RC-HUB-001: a DERIVED, append-only-in-spirit record
// of what the bounded Diamond implementation actually covers, what it withholds,
// and which absences stay typed. Nothing here is storage, schema, a permission
// or a runtime grant. Every row is computed at call time from code that already
// exists; no capability is claimed because it sounded complete.
//
// Progress is evidence, not aspiration: a row is `implemented` only when a
// constant, matrix or module in this repository demonstrates it.

import { MAX_PERMITTED_TIER, TIER_ORDER, FORBIDDEN_CAPABILITIES, DEFAULT_ENVELOPE } from "../types";
import { PROBES } from "./probes";
import { DIAMOND_ACTION_MATRIX, DIAMOND_STAFF_ROLES } from "./roles";
import { DIAMOND_NOTIFICATION_EVENTS } from "./notifications";
import { STANDING_TRANSITIONS, CONFIDENCE_CEILING } from "./findings";
import { seedById } from "@/modules/holonarchy/seeds/register";
import { SEED_PROMOTION_RECEIPTS, promotionsForSeed } from "@/modules/holonarchy/seeds/promotions";

export const DIAMOND_CLAIM_ID = "RC-DIAMOND-001" as const;
export const DIAMOND_RECEIPT_ID = "RES-RC-DIAMOND-001-2026-09-10" as const;
export const DIAMOND_RECEIPT_AT = "2026-09-10T00:00:00.000Z" as const;

/** Explicit ceiling label carried by the receipt. */
export const DIAMOND_RECEIPT_LABEL =
  "BOUNDED IMPLEMENTATION — DEFENSIVE SCOPE ONLY, NO RUNTIME EXPANSION AUTHORISED" as const;

export type CapabilityState = "implemented" | "partial" | "withheld" | "unknown";

export interface DiamondCapabilityRow {
  id: string;
  /** Which part of the bounded doctrine this row answers to. */
  area: "authorisation" | "consequence_ceiling" | "observation" | "epistemics" | "provenance" | "governance";
  statement: string;
  state: CapabilityState;
  /** Repository evidence. Paths only — never a claim without a file behind it. */
  evidence: string[];
  detail: string;
}

export interface DiamondTypedAbsence {
  kind: "not-yet-declared" | "status-unknown" | "deliberately-withheld";
  subject: string;
  note: string;
}

export type DiamondReceiptOutcome =
  | "bounded_implementation_established"
  | "bounded_implementation_partial"
  | "unresolved";

export interface DiamondImplementationReceipt {
  receiptId: typeof DIAMOND_RECEIPT_ID;
  claimId: typeof DIAMOND_CLAIM_ID;
  /** Seed identity this receipt reports on. */
  seedId: "seed.diamond-bounded-interface";
  /** Deferred successor. Named so the boundary is legible, never activated. */
  deferredSuccessorId: "seed.diamond-runtime-expansion";
  seedStanding: string;
  deferredSuccessorStanding: string;
  /** Human decisions this implementation currently stands on, oldest first. */
  governingReceipts: { id: string; decidedAt: string; decisionActor: string; scope: string }[];
  /**
   * Receipts preserved as history but corrected by a later receipt. They are
   * never authority: preservation is not governance.
   */
  historicalReceipts: {
    id: string;
    decidedAt: string;
    decisionActor: string;
    scope: string;
    correctedBy: string;
  }[];
  capabilities: DiamondCapabilityRow[];
  withheld: string[];
  typedAbsences: DiamondTypedAbsence[];
  consequenceCeiling: string;
  tiersAboveCeiling: string[];
  categoricalRefusals: string[];
  surfaces: string[];
  authorityBefore: "bounded_defensive_implementation";
  authorityAfter: "bounded_defensive_implementation";
  outcome: DiamondReceiptOutcome;
  unresolvedQuestions: string[];
  createdAt: string;
  label: typeof DIAMOND_RECEIPT_LABEL;
}

function capabilityRows(): DiamondCapabilityRow[] {
  const ceilingIndex = TIER_ORDER.indexOf(MAX_PERMITTED_TIER);
  return [
    {
      id: "cap.attested-targets",
      area: "authorisation",
      statement: "No target may be tested without a registered target and a valid, expiring, non-transferable attestation.",
      state: "implemented",
      evidence: ["src/modules/diamond/lib/scope.ts", "src/modules/diamond/lib/guardian.ts", "src/routes/_app.more.diamond.index.tsx"],
      detail: "Scope declaration refuses unbounded hosts; attestation is checked before any probe is issued.",
    },
    {
      id: "cap.scope-discipline",
      area: "authorisation",
      statement: "Over-broad scopes are refused at declaration time, and self-discovered hosts are never auto-authorised.",
      state: "implemented",
      evidence: ["src/modules/diamond/lib/scope.ts"],
      detail: "scopeIsOverBroad / urlInScope gate every request URL against the declared host list.",
    },
    {
      id: "cap.tier-ceiling",
      area: "consequence_ceiling",
      statement: `The consequence ladder is capped at ${MAX_PERMITTED_TIER}; higher rungs are impossible in this build.`,
      state: "implemented",
      evidence: ["src/modules/diamond/types.ts", "src/modules/diamond/lib/guardian.ts", "src/modules/diamond/lib/approvals.ts"],
      detail: `${ceilingIndex + 1} of ${TIER_ORDER.length} tiers are reachable; the remainder are refused at any approval level.`,
    },
    {
      id: "cap.categorical-refusals",
      area: "consequence_ceiling",
      statement: "Persistence, credential theft, exfiltration, privilege escalation, denial of service, destruction, log tampering and third-party testing are categorically refused.",
      state: "implemented",
      evidence: ["src/modules/diamond/types.ts#FORBIDDEN_CAPABILITIES", "src/modules/diamond/lib/guardian.ts"],
      detail: `${FORBIDDEN_CAPABILITIES.size} forbidden capabilities are enumerated and enforced, not documented only.`,
    },
    {
      id: "cap.passive-probes",
      area: "observation",
      statement: "Observation is passive: a single GET per probe, response bodies never read, envelope enforced.",
      state: "implemented",
      evidence: ["src/modules/diamond/lib/probes.ts", "src/modules/diamond/lib/executor.ts", "src/modules/diamond/lib/envelope.ts"],
      detail: `${PROBES.length} passive probes; envelope caps ${DEFAULT_ENVELOPE.maxRequests} requests and ${DEFAULT_ENVELOPE.maxConcurrency} concurrent connections.`,
    },
    {
      id: "cap.abort",
      area: "observation",
      statement: "Abort and emergency stop can never be blocked by any gate, in either direction.",
      state: "implemented",
      evidence: ["src/modules/diamond/lib/envelope.ts#abortRun", "src/modules/diamond/lib/diamond.functions.ts#abortDiamond"],
      detail: "Abort is exposed on the console hero and honoured mid-run.",
    },
    {
      id: "cap.finding-epistemics",
      area: "epistemics",
      statement: "Finding standing progresses only on recorded reproduction or retest, and confidence is ceilinged per standing.",
      state: "implemented",
      evidence: ["src/modules/diamond/lib/findings.ts"],
      detail: `${STANDING_TRANSITIONS.size} standings with declared transitions; the highest confidence ceiling is ${Math.max(...CONFIDENCE_CEILING.values())}, never 1.`,
    },
    {
      id: "cap.typed-absence",
      area: "epistemics",
      statement: "A probe that could not observe anything records a typed absence rather than a pass.",
      state: "implemented",
      evidence: ["src/modules/diamond/lib/executor.ts", "src/modules/diamond/DOCTRINE.md"],
      detail: "Interpretation distinguishes 'not observed' from 'observed absent'.",
    },
    {
      id: "cap.refusals-as-evidence",
      area: "provenance",
      statement: "Every blocked action is recorded as a security event, never silently discarded.",
      state: "implemented",
      evidence: ["src/modules/diamond/lib/diamond.server.ts", "src/routes/_app.more.diamond.index.tsx"],
      detail: "Refusals persist with intent, tier, constrained party and reason, and render in the console.",
    },
    {
      id: "cap.run-provenance",
      area: "provenance",
      statement: "Each run records operator, agent, target, scope, tier, reason, method, time, result and consequence.",
      state: "implemented",
      evidence: ["src/routes/_app.more.diamond.runs.$runId.tsx", "src/modules/diamond/lib/run-diff.ts", "src/modules/diamond/lib/report.ts"],
      detail: "Run detail, baseline/retest diff and an exportable report render from recorded provenance.",
    },
    {
      id: "cap.role-matrix",
      area: "governance",
      statement: "Actions and tier approvals are gated by an explicit role matrix rather than ambient trust.",
      state: "implemented",
      evidence: ["src/modules/diamond/lib/roles.ts", "src/routes/_app.more.diamond.operator.tsx"],
      detail: `${DIAMOND_ACTION_MATRIX.length} actions across ${DIAMOND_STAFF_ROLES.length} staff roles.`,
    },
    {
      id: "cap.notifications",
      area: "governance",
      statement: "Security-relevant transitions can notify declared channels without widening authority.",
      state: "implemented",
      evidence: ["src/modules/diamond/lib/notifications.ts", "src/routes/_app.more.diamond.notifications.tsx"],
      detail: `${DIAMOND_NOTIFICATION_EVENTS.length} notifiable events; channels are declared, enabled and revocable by an operator.`,
    },
    {
      id: "cap.authenticated-testing",
      area: "authorisation",
      statement: "Authenticated probing with operator-supplied credentials.",
      state: "withheld",
      evidence: ["src/modules/holonarchy/seeds/register.ts#seed.diamond-runtime-expansion"],
      detail: "Deferred to the successor seed. Not implemented, not scheduled, not partially wired.",
    },
    {
      id: "cap.third-party-targets",
      area: "authorisation",
      statement: "Testing systems owned by a third party.",
      state: "withheld",
      evidence: ["src/modules/diamond/DOCTRINE.md", "src/modules/holonarchy/seeds/register.ts#seed.diamond-runtime-expansion"],
      detail: "Categorically refused at the bounded scope; any change is a constitutional decision, not a setting.",
    },
    {
      id: "cap.autonomous-scheduling",
      area: "governance",
      statement: "Diamond scheduling and executing assessments without a human initiating the run.",
      state: "withheld",
      evidence: ["src/modules/holonarchy/seeds/register.ts#seed.diamond-runtime-expansion"],
      detail: "Every run in this build originates from an operator action.",
    },
  ];
}

export function buildDiamondImplementationReceipt(
  at: string = DIAMOND_RECEIPT_AT,
): DiamondImplementationReceipt {
  const bounded = seedById("seed.diamond-bounded-interface");
  const expansion = seedById("seed.diamond-runtime-expansion");
  const capabilities = capabilityRows();

  const bounded_rows = capabilities.filter((c) => c.state !== "withheld");
  const allImplemented = bounded_rows.every((c) => c.state === "implemented");
  const outcome: DiamondReceiptOutcome =
    !bounded || bounded.standing !== "established"
      ? "unresolved"
      : allImplemented
        ? "bounded_implementation_established"
        : "bounded_implementation_partial";

  const allReceipts = promotionsForSeed("seed.diamond-bounded-interface").concat(
    promotionsForSeed("seed.diamond-runtime-expansion"),
  );
  // A corrected receipt stays in the record forever, but it stops governing the
  // moment something corrects it. History and authority are different sets.
  const corrected = new Set(
    SEED_PROMOTION_RECEIPTS.map((r) => r.corrects).filter((id): id is string => Boolean(id)),
  );
  const receipts = allReceipts.filter((r) => !corrected.has(r.id));
  const historical = allReceipts.filter((r) => corrected.has(r.id));
  const row = (r: (typeof allReceipts)[number]) => ({
    id: r.id,
    decidedAt: r.decidedAt,
    decisionActor: r.decisionActor,
    scope: r.scope,
  });

  return {
    receiptId: DIAMOND_RECEIPT_ID,
    claimId: DIAMOND_CLAIM_ID,
    seedId: "seed.diamond-bounded-interface",
    deferredSuccessorId: "seed.diamond-runtime-expansion",
    seedStanding: bounded?.standing ?? "unknown",
    deferredSuccessorStanding: expansion?.standing ?? "unknown",
    governingReceipts: receipts
      .slice()
      .sort((a, b) => a.decidedAt.localeCompare(b.decidedAt))
      .map(row),
    historicalReceipts: historical
      .slice()
      .sort((a, b) => a.decidedAt.localeCompare(b.decidedAt))
      .map((r) => ({
        ...row(r),
        correctedBy:
          SEED_PROMOTION_RECEIPTS.find((c) => c.corrects === r.id)?.id ?? "unknown",
      })),
    capabilities,
    withheld: [
      ...new Set(
        receipts.flatMap((r) => r.withheld).concat([
          "Authenticated testing",
          "Third-party targets",
          `Any probe tier above ${MAX_PERMITTED_TIER}`,
          "Autonomous scheduling",
        ]),
      ),
    ],
    typedAbsences: [
      {
        kind: "deliberately-withheld",
        subject: "runtime expansion beyond the bounded defensive scope",
        note: "Recorded under seed.diamond-runtime-expansion with runtime ceiling no_runtime. Withheld, not missing.",
      },
      {
        kind: "status-unknown",
        subject: "Diamond's independent continuity",
        note: "No standalone embodiment is observed; Diamond remains an Atlas capability, not a promoted holon.",
      },
      {
        kind: "not-yet-declared",
        subject: "external attestation authority",
        note: "Only self-owned attestation is evidenced. No third-party authorisation path is declared.",
      },
    ],
    consequenceCeiling: MAX_PERMITTED_TIER,
    tiersAboveCeiling: TIER_ORDER.slice(TIER_ORDER.indexOf(MAX_PERMITTED_TIER) + 1).map(String),
    categoricalRefusals: [...FORBIDDEN_CAPABILITIES.keys()].map(String),
    surfaces: [
      "/more/diamond — console: targets, attestations, runs, findings, refusals",
      "/more/diamond/operator — role matrix and tier approvals",
      "/more/diamond/notifications — declared channels",
      "/more/diamond/report — pre-publication report",
      "/more/diamond/receipt — this receipt",
    ],
    authorityBefore: "bounded_defensive_implementation",
    authorityAfter: "bounded_defensive_implementation",
    outcome,
    unresolvedQuestions: [
      "Does Diamond have independent continuity, or is it permanently an Atlas specialisation?",
      "What evidence would justify an external attestation basis without widening the consequence ceiling?",
    ],
    createdAt: at,
    label: DIAMOND_RECEIPT_LABEL,
  };
}

export interface DiamondProgress {
  implemented: number;
  boundedTotal: number;
  withheld: number;
  percent: number;
}

/** Progress over the BOUNDED scope only. Withheld rows are never counted as debt. */
export function diamondReceiptProgress(
  receipt: DiamondImplementationReceipt = buildDiamondImplementationReceipt(),
): DiamondProgress {
  const bounded = receipt.capabilities.filter((c) => c.state !== "withheld");
  const implemented = bounded.filter((c) => c.state === "implemented").length;
  return {
    implemented,
    boundedTotal: bounded.length,
    withheld: receipt.capabilities.length - bounded.length,
    percent: bounded.length === 0 ? 0 : Math.round((implemented / bounded.length) * 100),
  };
}
