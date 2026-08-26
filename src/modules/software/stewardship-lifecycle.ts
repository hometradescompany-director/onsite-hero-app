// Stewardship lifecycle for STEWARDED_BY.
//
// A `stewarded-by` relation says WHO is responsible. It does not say SINCE
// WHEN, UNDER WHAT STANDING, or WHAT CAME BEFORE. This file adds that missing
// dimension as a projection over the existing relation — no new primitive, no
// new storage. Episodes are append-only: a state is never rewritten, only
// superseded by a later episode that names its predecessor.
//
// Invariant: a relation's current standing is the standing of its LAST episode.
// Silence is not stewardship — a relation with no episode is `unknown`, never
// assumed active.

import type { ProvenanceConfidence } from "./types";

export type StewardshipState =
  | "proposed"
  | "active"
  | "suspended"
  | "transferred"
  | "relinquished"
  | "ended";

export interface StewardshipStateDefinition {
  state: StewardshipState;
  label: string;
  /** What the state means for responsibility right now. */
  meaning: string;
  /** Whether responsibility is currently carried by this steward. */
  carriesResponsibility: boolean;
  /** States that may legally follow this one. */
  mayBecome: StewardshipState[];
}

export const STEWARDSHIP_STATES: StewardshipStateDefinition[] = [
  {
    state: "proposed",
    label: "Proposed",
    meaning: "A steward has been nominated but has not accepted or begun carrying responsibility.",
    carriesResponsibility: false,
    mayBecome: ["active", "ended"],
  },
  {
    state: "active",
    label: "Active",
    meaning: "The steward currently carries care, continuity, governance, constraint and consequence.",
    carriesResponsibility: true,
    mayBecome: ["suspended", "transferred", "relinquished", "ended"],
  },
  {
    state: "suspended",
    label: "Suspended",
    meaning: "Responsibility is paused — not withdrawn. The relationship persists and may resume.",
    carriesResponsibility: false,
    mayBecome: ["active", "transferred", "relinquished", "ended"],
  },
  {
    state: "transferred",
    label: "Transferred",
    meaning: "Responsibility has passed to a named successor. The historical episode remains readable.",
    carriesResponsibility: false,
    mayBecome: [],
  },
  {
    state: "relinquished",
    label: "Relinquished",
    meaning: "The steward stepped down with no successor named. Responsibility is unheld until re-declared.",
    carriesResponsibility: false,
    mayBecome: [],
  },
  {
    state: "ended",
    label: "Ended",
    meaning: "The stewardship relationship closed (subject archived, nomination withdrawn, or scope dissolved).",
    carriesResponsibility: false,
    mayBecome: [],
  },
];

export const TERMINAL_STATES: StewardshipState[] = ["transferred", "relinquished", "ended"];

export function stateDefinition(state: StewardshipState): StewardshipStateDefinition {
  return STEWARDSHIP_STATES.find((s) => s.state === state)!;
}

/** One append-only episode in a stewardship relationship. */
export interface StewardshipEpisode {
  id: string;
  /** Identity being stewarded. */
  subjectId: string;
  /** Actor carrying (or nominated for) the responsibility. */
  stewardId: string;
  state: StewardshipState;
  /** ISO timestamp the state was entered. */
  at: string;
  /** Where the state came from: doctrine file, session, declaration. */
  source: string;
  confidence: ProvenanceConfidence;
  /** Why the state changed. Never inferred. */
  reason: string;
  /** Episode this one follows, if any. First episode has none. */
  supersedes?: string;
  /** Required when state is `transferred`: who received the responsibility. */
  successorId?: string;
  /** Scope of the responsibility, when narrower than the whole identity. */
  scope?: string;
}

/** Declared episodes for Atlas. Append new entries; never edit prior ones. */
export const STEWARDSHIP_EPISODES: StewardshipEpisode[] = [
  {
    id: "stw.atlas.jarrod.1",
    subjectId: "identity.atlas",
    stewardId: "person.jarrod-cobb",
    state: "proposed",
    at: "2026-08-08T00:00:00.000Z",
    source: "mem/doctrine/identity-parentage-stewardship-ownership.md",
    confidence: "declared",
    reason:
      "Ownership-versus-stewardship question opened; stewardship named but not yet separated from founding.",
  },
  {
    id: "stw.atlas.jarrod.2",
    subjectId: "identity.atlas",
    stewardId: "person.jarrod-cobb",
    state: "active",
    at: "2026-08-25T00:00:00.000Z",
    source: "src/modules/software/identity-ontology.ts — ONTOLOGY_RELATIONS (stewarded-by)",
    confidence: "declared",
    reason:
      "Answer candidate recorded: steward = responsibility relationship, separated from founding, parentage and legal ownership.",
    supersedes: "stw.atlas.jarrod.1",
    scope: "Care, continuity, governance, constraint, development and consequence of Atlas.",
  },
];

export interface ContinuityView {
  subjectId: string;
  stewardId: string;
  /** Episodes for this pair, oldest first. */
  episodes: StewardshipEpisode[];
  currentState: StewardshipState | "unknown";
  carriesResponsibility: boolean;
  since: string | null;
  successorId?: string;
}

/** Group episodes into one continuity view per subject+steward pair. */
export function continuityViews(
  episodes: StewardshipEpisode[] = STEWARDSHIP_EPISODES,
): ContinuityView[] {
  const groups = new Map<string, StewardshipEpisode[]>();
  for (const e of episodes) {
    const key = `${e.subjectId}::${e.stewardId}`;
    const list = groups.get(key) ?? [];
    list.push(e);
    groups.set(key, list);
  }
  return [...groups.entries()].map(([key, list]) => {
    const sorted = [...list].sort((a, b) => a.at.localeCompare(b.at));
    const last = sorted[sorted.length - 1]!;
    const [subjectId, stewardId] = key.split("::") as [string, string];
    return {
      subjectId,
      stewardId,
      episodes: sorted,
      currentState: last.state,
      carriesResponsibility: stateDefinition(last.state).carriesResponsibility,
      since: last.at,
      successorId: last.successorId,
    };
  });
}

/**
 * Current standing of one stewardship relation. Absence is typed: a relation
 * with no declared episode is `unknown`, never assumed active.
 */
export function currentStanding(
  subjectId: string,
  stewardId: string,
  episodes: StewardshipEpisode[] = STEWARDSHIP_EPISODES,
): ContinuityView {
  const view = continuityViews(episodes).find(
    (v) => v.subjectId === subjectId && v.stewardId === stewardId,
  );
  return (
    view ?? {
      subjectId,
      stewardId,
      episodes: [],
      currentState: "unknown",
      carriesResponsibility: false,
      since: null,
    }
  );
}

export interface LifecycleViolation {
  episodeId: string;
  problem: string;
}

/** Structural checks over the append-only ledger. Reported, never auto-fixed. */
export function validateEpisodes(
  episodes: StewardshipEpisode[] = STEWARDSHIP_EPISODES,
): LifecycleViolation[] {
  const violations: LifecycleViolation[] = [];
  const byId = new Map(episodes.map((e) => [e.id, e]));

  for (const e of episodes) {
    if (e.state === "transferred" && !e.successorId) {
      violations.push({
        episodeId: e.id,
        problem: "Transferred stewardship must name a successor; responsibility cannot vanish silently.",
      });
    }
    if (e.state !== "transferred" && e.successorId) {
      violations.push({
        episodeId: e.id,
        problem: "A successor may only be named on a `transferred` episode.",
      });
    }
    if (e.supersedes && !byId.has(e.supersedes)) {
      violations.push({ episodeId: e.id, problem: `Superseded episode ${e.supersedes} is not declared.` });
    }
  }

  for (const view of continuityViews(episodes)) {
    for (let i = 1; i < view.episodes.length; i++) {
      const prev = view.episodes[i - 1]!;
      const next = view.episodes[i]!;
      if (!stateDefinition(prev.state).mayBecome.includes(next.state)) {
        violations.push({
          episodeId: next.id,
          problem: `Illegal transition ${prev.state} → ${next.state}.`,
        });
      }
      if (next.supersedes !== prev.id) {
        violations.push({
          episodeId: next.id,
          problem: `Episode must supersede its predecessor ${prev.id} explicitly.`,
        });
      }
    }
  }

  return violations;
}

export const LIFECYCLE_LIMITS: string[] = [
  "A lifecycle state describes responsibility over time. It never implies ownership of an identity.",
  "Episodes are append-only: a state is superseded, never rewritten or deleted.",
  "A stewardship relation with no declared episode is unknown, not active.",
  "Transfer requires a named successor; relinquishment explicitly leaves responsibility unheld.",
];
