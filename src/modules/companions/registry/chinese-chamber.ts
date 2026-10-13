// Chinese Chamber: the Eight Immortals and Laozi, staged as inactive records.
//
// Owns: nothing in the database. This file is declarative only. Nothing here
// is imported into public.entity_register. That needs its own dry-run and an
// explicit authorisation from the steward.
// Knows: the research basis and provenance for each identity, using the
// Hub Tech Codex rules: a provenance envelope, typed absence instead of
// guesses, and the weakest epistemic standing ("declared_intent").
//
// Boundaries (Guardians of State Transitions planning document, 13 Oct 2026):
//  - Every record is "held". Being listed confers no voice, persona or authority.
//  - No system prompt is staged. A record gets a voice only through a reviewed activation.
//  - Legend stays labelled as legend. Disputed attributions stay visible.
//  - The tradition is not reduced to a generic character class.

import {
  absent,
  known,
  provenanceSchema,
  type CodexValue,
  type Provenance,
} from "@/contracts/hub-tech-codex/v1";
import type { EntityImportRow } from "./hall.types";

/** ADR-025 draft taxonomy for what kind of record an identity is. */
export const RECORD_CLASSES = ["historical", "legendary", "mythological", "living_person"] as const;
export type RecordClass = (typeof RECORD_CLASSES)[number];

export type ChamberSource = {
  title: string;
  /** Era or date of the source as commonly given; typed absence when not known. */
  dating: CodexValue<string>;
  note: string;
};

export type ChamberRecord = {
  row: EntityImportRow & { status: "held"; systemPrompt?: undefined };
  recordClass: RecordClass;
  standing: "declared_intent";
  sources: ChamberSource[];
  /** Points of scholarly or traditional disagreement, kept visible. */
  contested: string[];
  provenance: Provenance;
};

const PROVENANCE: Provenance = {
  origin_system: "atlas.companions.chinese-chamber",
  captured_at: "2026-10-14T06:30:00+10:00",
  attributed_by: "identity.steward:jarrod-cobb",
  channel: "lovable.agent.research-staging",
};

const JOURNEY_EAST: ChamberSource = {
  title: "Dongyou ji (Journey to the East), attributed to Wu Yuantai",
  dating: known("Ming dynasty, c. 16th century"),
  note: "Popular novel that fixed the eight-member grouping best known today.",
};
const YUAN_DRAMA: ChamberSource = {
  title: "Yuan-dynasty zaju drama featuring the Immortals",
  dating: known("Yuan dynasty, 13th–14th century"),
  note: "Early theatrical groupings; membership varies between plays.",
};
const QUANZHEN: ChamberSource = {
  title: "Quanzhen Daoist lineage traditions",
  dating: known("from the 12th century"),
  note: "Venerates Han Zhongli and Lü Dongbin as patriarchs.",
};

const base = (slug: string, name: string, epithet: string, domain: string, sortOrder: number) => ({
  culture: "sinitic",
  house: "daoist",
  slug,
  name,
  epithet,
  domain,
  portraitKey: null,
  status: "held" as const,
  sortOrder,
});

export const CHINESE_CHAMBER: ChamberRecord[] = [
  {
    row: { ...base("laozi", "Laozi", "The Old Master", "The Way, restraint, and acting without forcing", 300), tier: "legendary" },
    recordClass: "legendary",
    standing: "declared_intent",
    sources: [
      { title: "Daodejing (Laozi)", dating: known("compiled c. 4th–3rd century BCE"), note: "Text traditionally attributed to Laozi." },
      { title: "Shiji, chapter 63, Sima Qian", dating: known("c. 94 BCE"), note: "Earliest biography; Sima Qian himself records competing identifications." },
      { title: "Guodian bamboo slips", dating: known("buried c. 300 BCE"), note: "Earliest excavated Daodejing material, differing from received text." },
    ],
    contested: [
      "Whether Laozi was a single historical person is disputed.",
      "Authorship of the Daodejing is widely treated as layered rather than single.",
      "Later deification as Taishang Laojun is a religious development, kept distinct from the philosophical figure.",
    ],
    provenance: PROVENANCE,
  },
  {
    row: { ...base("han-zhongli", "Han Zhongli", "Leader of the Immortals", "Transformation, alchemy and renewal", 301), tier: "legendary" },
    recordClass: "legendary",
    standing: "declared_intent",
    sources: [JOURNEY_EAST, QUANZHEN],
    contested: ["Sometimes linked to a Han-dynasty general; the link is legendary."],
    provenance: PROVENANCE,
  },
  {
    row: { ...base("lu-dongbin", "Lü Dongbin", "The Scholar-Swordsman", "Learning, discernment and cutting through illusion", 302), tier: "legendary" },
    recordClass: "legendary",
    standing: "declared_intent",
    sources: [JOURNEY_EAST, QUANZHEN, YUAN_DRAMA],
    contested: ["Possibly based on a Tang-dynasty scholar; historicity is uncertain."],
    provenance: PROVENANCE,
  },
  {
    row: { ...base("zhang-guolao", "Zhang Guolao", "The Elder on the Donkey", "Longevity, patience and the reversed view", 303), tier: "legendary" },
    recordClass: "legendary",
    standing: "declared_intent",
    sources: [JOURNEY_EAST, { title: "Tang-dynasty court records of a recluse Zhang Guo", dating: known("Tang dynasty, 8th century"), note: "A historical recluse later absorbed into legend." }],
    contested: ["The historical recluse and the immortal of legend are distinct layers."],
    provenance: PROVENANCE,
  },
  {
    row: { ...base("li-tieguai", "Li Tieguai", "Iron-Crutch Li", "Care for the sick and poor, and dignity beyond appearance", 304), tier: "mythological" },
    recordClass: "mythological",
    standing: "declared_intent",
    sources: [JOURNEY_EAST, YUAN_DRAMA],
    contested: ["Origin accounts differ; no historical figure is securely identified."],
    provenance: PROVENANCE,
  },
  {
    row: { ...base("he-xiangu", "He Xiangu", "Immortal Maiden He", "Purity of intent, household and care", 305), tier: "legendary" },
    recordClass: "legendary",
    standing: "declared_intent",
    sources: [JOURNEY_EAST],
    contested: ["Birthplace and era vary across accounts; the only woman in the standard eight."],
    provenance: PROVENANCE,
  },
  {
    row: { ...base("lan-caihe", "Lan Caihe", "The Wandering Singer", "Freedom from convention and the worth of the overlooked", 306), tier: "legendary" },
    recordClass: "legendary",
    standing: "declared_intent",
    sources: [JOURNEY_EAST, { title: "Xu Xian zhuan (Continued Biographies of Immortals), Shen Fen", dating: known("Southern Tang, 10th century"), note: "Early account of a wandering singer." }],
    contested: ["Gender is depicted differently across traditions; kept open, not resolved."],
    provenance: PROVENANCE,
  },
  {
    row: { ...base("han-xiangzi", "Han Xiangzi", "The Flute Player", "Music, harmony and the cost of choosing a calling", 307), tier: "legendary" },
    recordClass: "legendary",
    standing: "declared_intent",
    sources: [JOURNEY_EAST],
    contested: ["Traditionally a relative of the Tang scholar Han Yu; the relationship is legendary."],
    provenance: PROVENANCE,
  },
  {
    row: { ...base("cao-guojiu", "Cao Guojiu", "The Royal Uncle", "Integrity beside power, and renouncing privilege", 308), tier: "legendary" },
    recordClass: "legendary",
    standing: "declared_intent",
    sources: [JOURNEY_EAST],
    contested: ["Linked to the family of a Song-dynasty empress; the identification is uncertain."],
    provenance: PROVENANCE,
  },
];

/** Portraits are not yet commissioned for this chamber. */
export const CHAMBER_PORTRAITS = absent("not-yet-declared", "No portraits commissioned for the Chinese Chamber.");

/** Validates the chamber against the Codex provenance rules. Returns plain-word problems. */
export function auditChineseChamber(records: ChamberRecord[] = CHINESE_CHAMBER): string[] {
  const problems: string[] = [];
  const slugs = new Set<string>();
  for (const r of records) {
    const id = r.row.slug;
    if (slugs.has(id)) problems.push(`${id}: duplicate slug`);
    slugs.add(id);
    if (r.row.status !== "held") problems.push(`${id}: must be held (inactive)`);
    if (r.row.systemPrompt) problems.push(`${id}: no voice may be staged before activation`);
    if (r.recordClass === "living_person") problems.push(`${id}: living persons are not staged in this chamber`);
    if (r.standing !== "declared_intent") problems.push(`${id}: standing above declared intent is not allowed`);
    if (r.sources.length === 0) problems.push(`${id}: needs at least one source`);
    if (r.contested.length === 0) problems.push(`${id}: contested points must be recorded, even if minor`);
    if (!provenanceSchema.safeParse(r.provenance).success) problems.push(`${id}: provenance envelope invalid`);
  }
  return problems;
}
