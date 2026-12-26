// Holon Genome — projections. A projection is a way of READING a snapshot.
// It establishes nothing about the world and changes nothing in the genome.

import type { AbsenceKind, GenomeEventKind, HolonGenomeSnapshot } from "./types";

export interface GenomeProjection<R> {
  readonly id: string;
  readonly label: string;
  readonly standing: "projection";
  readonly claimsExternalOntology: false;
  readonly traditionNote: string;
  readonly project: (snapshot: HolonGenomeSnapshot) => R;
}

export const TEN_WORLDS = [
  "hell",
  "hungry spirits",
  "animals",
  "asuras",
  "humans",
  "heavenly beings",
  "voice-hearers",
  "cause-awakened ones",
  "bodhisattvas",
  "buddhas",
] as const;

export const TEN_FACTORS = [
  "appearance",
  "nature",
  "entity",
  "power",
  "influence",
  "internal cause",
  "relation",
  "latent effect",
  "manifest effect",
  "consistency from beginning to end",
] as const;

export const THREE_REALMS = ["five components", "living beings", "environment"] as const;

export type World = (typeof TEN_WORLDS)[number];
export type Factor = (typeof TEN_FACTORS)[number];
export type Realm = (typeof THREE_REALMS)[number];

export interface Coordinate {
  readonly world: World;
  /** The mutual-possession axis: the world held within `world`. */
  readonly possessedWorld: World;
  readonly factor: Factor;
  readonly realm: Realm;
}

/** 10 worlds × 10 possessed worlds × 10 factors × 3 realms. Generated, never stored. */
export const COORDINATE_COUNT = 3000;

export function coordinateAt(index: number): Coordinate | null {
  if (!Number.isInteger(index) || index < 0 || index >= COORDINATE_COUNT) return null;
  const realm = THREE_REALMS[index % 3];
  const factor = TEN_FACTORS[Math.floor(index / 3) % 10];
  const possessedWorld = TEN_WORLDS[Math.floor(index / 30) % 10];
  const world = TEN_WORLDS[Math.floor(index / 300)];
  if (!realm || !factor || !possessedWorld || !world) return null;
  return { world, possessedWorld, factor, realm };
}

export function indexOfCoordinate(c: Coordinate): number {
  const w = TEN_WORLDS.indexOf(c.world);
  const p = TEN_WORLDS.indexOf(c.possessedWorld);
  const f = TEN_FACTORS.indexOf(c.factor);
  const r = THREE_REALMS.indexOf(c.realm);
  if (w < 0 || p < 0 || f < 0 || r < 0) return -1;
  return ((w * 10 + p) * 10 + f) * 3 + r;
}

/**
 * Declared reading table (spec I-9): the latest event kind selects a factor
 * and a realm. It is this module's interpretive choice, not a finding.
 */
export const EMPHASIS_BY_EVENT: Readonly<
  Record<GenomeEventKind, { readonly factor: Factor; readonly realm: Realm }>
> = {
  "genome.seeded": { factor: "entity", realm: "environment" },
  "orientation.inherited": { factor: "nature", realm: "five components" },
  "focus.allocated": { factor: "power", realm: "five components" },
  "focus.moved": { factor: "influence", realm: "five components" },
  "focus.released": { factor: "latent effect", realm: "five components" },
  "encounter.recorded": { factor: "relation", realm: "living beings" },
  "name.proposed": { factor: "appearance", realm: "living beings" },
  "name.resolved": { factor: "manifest effect", realm: "living beings" },
  "inheritance.returned": { factor: "consistency from beginning to end", realm: "environment" },
};

const STATUS_UNKNOWN: AbsenceKind = "status-unknown";

export interface IchinenSanzenReading {
  /** Every moment is read as holding the whole. */
  readonly momentHolds: 3000;
  readonly emphasis: { readonly factor: Factor; readonly realm: Realm; readonly fromEventKind: GenomeEventKind };
  /** The coordinates sharing the emphasised factor and realm (all 100 world pairs). */
  readonly emphasisedCoordinateCount: 100;
  readonly emphasisedIndexRange: { readonly count: 100; readonly sample: number };
  /** No evaluator exists that could honestly place a state in a world. */
  readonly worldAxes: { readonly kind: "unassessed"; readonly absence: AbsenceKind };
  readonly externalOntologyEstablished: false;
}

export const ICHINEN_SANZEN: GenomeProjection<IchinenSanzenReading> = {
  id: "ichinen-sanzen",
  label: "Three thousand worlds in a single moment",
  standing: "projection",
  claimsExternalOntology: false,
  traditionNote:
    "An interpretive reading borrowed from the Tiantai / Tendai teaching of ichinen sanzen: ten worlds, " +
    "each holding all ten through mutual possession (100), by ten factors, by three realms (3,000). " +
    "It is used here as a lens over a simulated state. It is not a claim about reality or about the tradition.",
  project(snapshot) {
    const latest = snapshot.events[snapshot.events.length - 1];
    const kind: GenomeEventKind = latest?.kind ?? "genome.seeded";
    const { factor, realm } = EMPHASIS_BY_EVENT[kind];
    const sample = TEN_FACTORS.indexOf(factor) * 3 + THREE_REALMS.indexOf(realm);
    return {
      momentHolds: 3000,
      emphasis: { factor, realm, fromEventKind: kind },
      emphasisedCoordinateCount: 100,
      emphasisedIndexRange: { count: 100, sample },
      worldAxes: { kind: "unassessed", absence: STATUS_UNKNOWN },
      externalOntologyEstablished: false,
    };
  },
};
