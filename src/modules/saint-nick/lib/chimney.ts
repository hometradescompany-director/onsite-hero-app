// Saint Nick Protocol — the chimney. Pure functions only.
//
// A receiving boundary for child systems (Home Flow and its siblings). The
// child inspects, validates, then accepts, defers, rejects or activates on its
// own terms and reports its state. Atlas gets a chimney, not the front wall
// removed: nothing here reaches inside the child, and nothing here can force
// activation.

import type {
  ChimneyState,
  DeliveryReceipt,
  Gift,
  GiftValidation,
  SaintNickDistribution,
} from "../types";
import { windowState } from "./package";

/** 1. inspect-manifest — what, if anything, is addressed to this child. */
export function inspectManifest(
  sealed: SaintNickDistribution,
  recipientId: string,
): Gift | null {
  return sealed.recipientManifest.gifts.find((g) => g.recipientId === recipientId) ?? null;
}

/**
 * 2. validate-gift — the child checks the gift against its own capabilities,
 * version and the declared window before touching anything.
 */
export function validateGift(
  sealed: SaintNickDistribution,
  recipientId: string,
  local: { version: string; capabilities: string[]; now: string },
): GiftValidation {
  const gift = inspectManifest(sealed, recipientId);
  const problems: string[] = [];

  if (!gift) {
    return { valid: false, gift: null, problems: ["No gift in this manifest is addressed here."] };
  }
  if (gift.state === "excluded") problems.push("This recipient is excluded from the distribution.");
  if (gift.state === "not_applicable") problems.push("Nothing in this development concerns this recipient.");

  const w = windowState(sealed, local.now);
  if (w === "before") problems.push("The delivery window has not opened.");
  if (w === "closed") problems.push("The delivery window has closed; request a re-seal rather than opening late.");

  for (const dep of sealed.dependencyRequirements) {
    if (dep.startsWith("version>=") && local.version < dep.slice("version>=".length)) {
      problems.push(`Local version ${local.version} does not satisfy ${dep}.`);
    }
  }
  for (const c of gift.granted) {
    if (!local.capabilities.includes(c.requiresCapability)) {
      problems.push(`Facet ${c.facet} requires capability ${c.requiresCapability}, which is not held locally.`);
    }
  }

  return { valid: problems.length === 0, gift, problems };
}

function receipt(
  recipientId: string,
  outcome: DeliveryReceipt["outcome"],
  at: string,
  note?: string,
): DeliveryReceipt {
  return { recipientId, outcome, at, ...(note ? { note } : {}) };
}

/** 3. accept — the child takes the gift. Acceptance is not activation. */
export function accept(recipientId: string, at: string, note?: string): DeliveryReceipt {
  return receipt(recipientId, "accepted", at, note ?? "Accepted; awaiting local activation conditions.");
}

/** 4. defer — a sleeping system opens later. Deferral is a lawful outcome. */
export function defer(recipientId: string, at: string, reason: string): DeliveryReceipt {
  return receipt(recipientId, "opened_later", at, `Deferred: ${reason}`);
}

/** 5. reject-with-reason — local authority refuses. A reason is mandatory. */
export function rejectWithReason(
  recipientId: string,
  at: string,
  reason: string,
): DeliveryReceipt {
  const stated = reason.trim();
  return receipt(
    recipientId,
    "declined",
    at,
    stated.length > 0 ? `Declined: ${stated}` : "Declined: no reason stated — treat as unexplained refusal.",
  );
}

/**
 * 6. activate — only after acceptance, only when every declared activation
 * condition is locally satisfied. Refuses rather than half-applying.
 */
export function activate(
  sealed: SaintNickDistribution,
  recipientId: string,
  satisfiedConditions: string[],
  at: string,
): { activated: boolean; unmet: string[]; receipt: DeliveryReceipt } {
  const unmet = sealed.activationConditions.filter((c) => !satisfiedConditions.includes(c));
  if (unmet.length > 0) {
    return {
      activated: false,
      unmet,
      receipt: receipt(recipientId, "opened_later", at, `Held: ${unmet.length} activation condition(s) unmet.`),
    };
  }
  return {
    activated: true,
    unmet: [],
    receipt: receipt(recipientId, "accepted", at, "Activated locally; verification rules apply from here."),
  };
}

/** 7. report-state — the child's own account of where it stands. */
export function reportState(
  sealed: SaintNickDistribution,
  recipientId: string,
  local: { version: string; capabilities: string[]; now: string; activated: boolean },
): ChimneyState {
  const validation = validateGift(sealed, recipientId, local);
  return {
    distributionId: sealed.distributionId,
    recipientId,
    localVersion: local.version,
    hasGift: validation.gift !== null,
    giftState: validation.gift?.state ?? null,
    grantedFacets: validation.gift?.granted.map((c) => c.facet) ?? [],
    withheldFacets: validation.gift?.withheld.map((w) => w.facet) ?? [],
    valid: validation.valid,
    problems: validation.problems,
    activated: local.activated,
    reportedAt: local.now,
  };
}
