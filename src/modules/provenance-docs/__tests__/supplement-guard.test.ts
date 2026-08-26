// CI guard: provenance-documentation supplements must PRESERVE existing
// uncertainty statements and may only APPEND connector evidence inside their own
// labelled supplement section.
//
// These tests read the actual markdown files. A future edit that deletes a
// retained uncertainty, moves connector identifiers up into the original record,
// or promotes the documentation-only commit into a capability baseline fails
// here rather than quietly rewriting Atlas provenance.

import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  CAPABILITY_BASELINE_SHA,
  DOC_SUPPLEMENTS,
  PROVENANCE_DOCS_COMMIT_SHA,
  documentationTransitionEvidence,
} from "../supplements";

const root = process.cwd();
const read = (p: string) => readFileSync(join(root, p), "utf8");

/** Text of the document before its supplement heading. */
function beforeSupplement(body: string, heading: string): string {
  const idx = body.indexOf(heading);
  expect(idx, `supplement heading missing: ${heading}`).toBeGreaterThan(-1);
  return body.slice(0, idx);
}

function afterSupplement(body: string, heading: string): string {
  const idx = body.indexOf(heading);
  return body.slice(idx);
}

describe("provenance docs supplements", () => {
  for (const s of DOC_SUPPLEMENTS) {
    describe(s.path, () => {
      const body = read(s.path);

      it("carries its labelled, dated supplement section", () => {
        expect(body).toContain(s.supplementHeading);
        expect(body).toContain(s.recordedOn);
      });

      it("preserves every retained uncertainty statement verbatim", () => {
        for (const p of s.preserved) {
          expect(body, p.preservedBecause).toContain(p.quote);
        }
      });

      it("keeps retained uncertainties in the original record, not the supplement", () => {
        const original = beforeSupplement(body, s.supplementHeading);
        for (const p of s.preserved) {
          expect(original, `moved into supplement: ${p.quote}`).toContain(p.quote);
        }
      });

      it("confines documentation-transition identifiers to the supplement section", () => {
        const original = beforeSupplement(body, s.supplementHeading);
        const supplement = afterSupplement(body, s.supplementHeading);
        for (const e of documentationTransitionEvidence(s)) {
          expect(supplement, `${e.label} must appear in the supplement`).toContain(e.value);
          expect(original, `${e.label} leaked into the pre-supplement record`).not.toContain(e.value);
        }
      });

      it("declares the supplement as implication-correcting and non-rewriting", () => {
        const supplement = afterSupplement(body, s.supplementHeading);
        expect(supplement.toLowerCase()).toMatch(/not a rewrite|appended (evidence|supplement)/);
        expect(s.correctsImplicationOnly.length).toBeGreaterThan(0);
        expect(s.nonClaims.length).toBeGreaterThan(0);
      });

      it("never promotes the documentation commit into a capability baseline", () => {
        const supplement = afterSupplement(body, s.supplementHeading);
        if (supplement.includes(PROVENANCE_DOCS_COMMIT_SHA)) {
          expect(supplement).toContain(CAPABILITY_BASELINE_SHA);
          expect(supplement.toLowerCase()).toMatch(
            /not part of the capabilities|excluded from the capabilities|documentation state transition/,
          );
        }
      });

      it("records what each cited identifier does not establish", () => {
        for (const e of s.evidence) {
          expect(e.doesNotEstablish.length, e.label).toBeGreaterThan(12);
        }
      });
    });
  }

  it("keeps the frozen capability baseline distinct from the docs commit", () => {
    expect(CAPABILITY_BASELINE_SHA).not.toBe(PROVENANCE_DOCS_COMMIT_SHA);
  });

  it("scopes supplements to documentation only — no runtime or schema claim", () => {
    for (const s of DOC_SUPPLEMENTS) {
      const body = read(s.path);
      const supplement = afterSupplement(body, s.supplementHeading);
      expect(supplement).not.toMatch(/\bCREATE TABLE\b|\bALTER TABLE\b/i);
    }
  });
});
