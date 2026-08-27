// Synthetic adapter — a demo source that is honest about being a demo.
//
// Every observation it emits carries `synthetic: true`, which propagates
// through lens results and into recommendations, and is rendered as a visible
// label in Chippy. Synthetic evidence never masquerades as real evidence.
//
// It exists so the Eyes pipeline can be exercised end to end before any real
// connector is authorised. It reads nothing and touches nothing.

import {
  defineAdapter,
  type AdapterReadResult,
  type EyesObservation,
  type FactValue,
  type ObservationSubject,
  type ObservationWindow,
  type ObservationAdapterV1,
} from "../contracts/observation-adapter.v1";
import type { AbsenceKind, EyesStanding } from "../contracts/standing";

/** Deterministic PRNG so the demo is reproducible and testable. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(rand: () => number, items: readonly T[]): T {
  return items[Math.floor(rand() * items.length)]!;
}

export interface SyntheticProfile {
  id: string;
  name: string;
  system: string;
  category: string;
  /** How long the demo source has been observed, in days. */
  spanDays: number;
  observationCount: number;
  seed: number;
  /**
   * When true, sightings are sparse at the start of the span and cluster near
   * the present — the shape of a source Eyes has only just started watching
   * properly. Sufficiency is therefore reached late, so 2T has not yet passed.
   */
  earlySparse?: boolean;
  /** Short line explaining what this fixture is meant to demonstrate. */
  demonstrates: string;
}

const WORKFLOWS = ["quote → job", "job → invoice", "enquiry → quote"] as const;
const ROLES = ["office", "estimator", "installer", "apprentice"] as const;
const STEPS = ["awaiting measure", "awaiting pricing", "awaiting approval", "awaiting materials"] as const;
const SURFACES = ["job detail", "quote builder", "materials list", "customer history"] as const;

function fact(...pairs: Array<[string, FactValue]>): Record<string, FactValue> {
  return Object.fromEntries(pairs);
}

function buildObservations(profile: SyntheticProfile, endMs: number): EyesObservation[] {
  const rand = mulberry32(profile.seed);
  const spanMs = profile.spanDays * 24 * 60 * 60 * 1000;
  const startMs = endMs - spanMs;
  const out: EyesObservation[] = [];

  for (let i = 0; i < profile.observationCount; i += 1) {
    const progress = i / profile.observationCount;
    const curved = profile.earlySparse ? Math.pow(progress, 1 / 5) : progress;
    const at = new Date(startMs + spanMs * curved).toISOString();
    const roll = rand();
    let subject: ObservationSubject;
    let facts: Record<string, FactValue>;
    let absent: Array<{ field: string; absence: AbsenceKind; note?: string }> = [];
    let standing: EyesStanding = "observed";

    if (roll < 0.2) {
      subject = "record_transition";
      const backwards = rand() < 0.3;
      facts = fact(
        ["workflow", pick(rand, WORKFLOWS)],
        ["from_status", backwards ? "approved" : "draft"],
        ["to_status", backwards ? "draft" : "approved"],
        ["actor_role", pick(rand, ROLES)],
        ["backwards", backwards],
      );
      absent = [{ field: "reason", absence: "never-existed", note: "Source records no reason." }];
    } else if (roll < 0.38) {
      subject = "field";
      facts = fact(
        ["record_kind", "job"],
        ["field", pick(rand, ["site_access_notes", "roof_pitch", "purchase_order"])],
        ["populated", rand() > 0.45],
        ["format_variants", Math.floor(rand() * 5)],
      );
    } else if (roll < 0.54) {
      subject = "handoff";
      facts = fact(
        ["workflow", pick(rand, WORKFLOWS)],
        ["from_role", "estimator"],
        ["to_role", "installer"],
        ["context_carried", rand() > 0.45],
        ["gap_minutes", Math.round(rand() * 600)],
      );
    } else if (roll < 0.66) {
      subject = "timing";
      const step = pick(rand, STEPS);
      facts = fact(
        ["workflow", pick(rand, WORKFLOWS)],
        ["step", step],
        ["wait_minutes", step === "awaiting pricing" ? 240 + rand() * 600 : 20 + rand() * 90],
      );
    } else if (roll < 0.76) {
      subject = "ui_surface";
      facts = fact(
        ["surface", pick(rand, SURFACES)],
        ["navigation_depth", 1 + Math.floor(rand() * 5)],
        ["repeat_visits_before_action", Math.floor(rand() * 4)],
      );
    } else if (roll < 0.86) {
      subject = "permission_outcome";
      const denied = rand() < 0.35;
      facts = fact(
        ["role", pick(rand, ROLES)],
        ["action", "edit_priced_quote"],
        ["outcome", denied ? "denied" : "allowed"],
        ["workaround_followed", denied && rand() < 0.5],
      );
      standing = "observed";
    } else if (roll < 0.94) {
      subject = "cross_system_link";
      facts = fact(
        ["system_a", profile.system],
        ["system_b", "accounting-package"],
        ["key", `ref-${Math.floor(rand() * 900 + 100)}`],
        ["matched", rand() > 0.25],
        ["divergent_field", rand() > 0.6 ? "total_ex_gst" : ""],
      );
      standing = "derived";
    } else {
      subject = "record";
      const hasOrigin = rand() > 0.4;
      facts = fact(["record_kind", "job"], ["has_origin", hasOrigin]);
      if (!hasOrigin) {
        absent = [{
          field: "origin",
          absence: "provenance-lost",
          note: "Record predates the source system's audit log.",
        }];
      }
    }

    out.push({
      id: `${profile.id}-obs-${i}`,
      adapterId: profile.id,
      adapterVersion: "0.1.0",
      sourceRef: {
        system: profile.system,
        kind: subject,
        externalId: `syn-${profile.seed}-${i}`,
      },
      subject,
      observedAt: at,
      window: { from: new Date(startMs).toISOString(), to: new Date(endMs).toISOString() },
      standing,
      facts,
      absent,
      synthetic: true,
    });
  }
  return out;
}

export function createSyntheticAdapter(profile: SyntheticProfile): ObservationAdapterV1 {
  return defineAdapter({
    contract: "ObservationAdapter/v1",
    id: profile.id,
    version: "0.1.0",
    name: profile.name,
    purpose: `Demo evidence for the Eyes pipeline. ${profile.demonstrates}`,
    sourceSystem: {
      system: profile.system,
      category: profile.category,
      tenantRef: "demo-tenant",
      label: profile.name,
    },
    method: "synthetic_fixture",
    capabilities: [
      "read:records",
      "read:record_history",
      "read:workflow_steps",
      "read:permission_outcomes",
      "read:timings",
      "read:ui_surfaces",
      "read:links_between_systems",
      "read:field_metadata",
    ],
    authorisation: {
      kind: "no_external_source",
      grantedByRef: null,
      grantedAt: null,
      excludes: ["Any real customer, property, job or financial data."],
      statement: "Generated locally. No external system is contacted and nothing is read.",
    },
    reliability: {
      knownLimitations: [
        "This is fabricated data. Nothing it shows happened.",
        "Patterns are seeded to exercise every lens, not sampled from reality.",
      ],
      notCollected: ["Names", "addresses", "contact details", "financial values"],
      expectedLagMinutes: 0,
      silentGapsPossible: false,
    },
    synthetic: true,

    async observe(window: ObservationWindow): Promise<AdapterReadResult> {
      const endMs = Date.parse(window.to);
      const observations = buildObservations(profile, endMs);
      return {
        adapterId: profile.id,
        window,
        observations,
        coverageGaps: [{
          field: "real_world_correspondence",
          absence: "never-existed",
          note: "Synthetic fixture. No claim about any real business is being made.",
        }],
        freshness: this.freshness(),
      };
    },

    freshness() {
      return {
        lastObservedAt: new Date().toISOString(),
        state: "connected",
        reason: "Synthetic fixtures are always available.",
      };
    },
  });
}

/** Two contrasting demo sources: one watched long enough, one not. */
export const DEMO_PROFILES: readonly SyntheticProfile[] = [
  {
    id: "synthetic.seasoned-console",
    name: "Demo job console (long-watched)",
    system: "demo-jobs-console",
    category: "job management",
    spanDays: 45,
    observationCount: 90,
    seed: 20260214,
    demonstrates: "Enough elapsed observation for the double-down gate to open.",
  },
  {
    id: "synthetic.fresh-console",
    name: "Demo job console (just connected)",
    system: "demo-fresh-console",
    category: "job management",
    spanDays: 3,
    observationCount: 40,
    seed: 771,
    earlySparse: true,
    demonstrates: "A source Eyes has only just met — recommendations stay locked.",
  },
] as const;
