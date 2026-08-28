import { describe, expect, it } from "vitest";

import { HOLON_TEMPLATE_BY_KEY } from "@/modules/holons/taxonomy";
import {
  assertNoAuthorityGranted,
  holonRecipient,
  planWisdomDistribution,
} from "../lib/wisdom";
import type { Recipient } from "../types";
import { DEMONSTRATION_PACKAGES } from "../lib/receipts-audit";

function template(key: string) {
  const t = HOLON_TEMPLATE_BY_KEY[key];
  if (!t) throw new Error(`missing template ${key}`);
  return t;
}

/** Deterministic, comparable shape: what a recipient actually ends up with. */
function projectionOf(recipients: Recipient[]) {
  const { plan, refusals } = planWisdomDistribution(DEMONSTRATION_PACKAGES.accepted, recipients);
  if (!plan) return { refused: true, refusals };
  return {
    refused: false,
    standingAfterDelivery: plan.standingAfterDelivery,
    authorityViolations: assertNoAuthorityGranted(plan.manifest.gifts),
    recipients: plan.manifest.gifts.map((gift) => ({
      recipientId: gift.recipientId,
      deliveryState: gift.state,
      granted: gift.granted.map((c) => {
        const provenance = plan.provenanceIndex[c.facet]!;
        return {
          facet: c.facet,
          form: provenance.form,
          standing: provenance.standing,
          sourceIds: provenance.sources.map((s) => `${s.kind}:${s.id}`),
          payloadSummary: c.payload.slice(0, 80),
          contradictions: provenance.contradictions,
        };
      }),
      withheld: gift.withheld,
    })),
  };
}

describe("role-appropriate projection snapshots", () => {
  it("projects differently across sectors (plumber vs bookkeeper)", () => {
    expect(
      projectionOf([holonRecipient(template("plumber")), holonRecipient(template("bookkeeper"))]),
    ).toMatchSnapshot();
  });

  it("projects differently across relationship profiles within a sector", () => {
    expect(
      projectionOf([
        // Same sector, plain relationship profile.
        holonRecipient(template("bookkeeper")),
        // Same sector, but this identity excludes the cost questions and is asleep.
        holonRecipient(template("bookkeeper"), {
          state: "sleeping",
          unsafeFacets: ["callback-cost-questions"],
          extraCapabilities: ["role:ledger-reviewer"],
        }),
      ]),
    ).toMatchSnapshot();
  });

  it("snapshots a refused distribution caused by invalid provenance", () => {
    const { plan, refusal, refusals } = planWisdomDistribution(DEMONSTRATION_PACKAGES.refused, [
      holonRecipient(template("plumber")),
      holonRecipient(template("bookkeeper")),
    ]);
    expect(plan).toBeNull();
    expect({ refusal, refusals }).toMatchSnapshot();
  });
});
