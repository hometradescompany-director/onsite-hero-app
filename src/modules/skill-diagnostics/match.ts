// Skill Diagnostics — request matcher.
//
// Replays trigger matching locally so the diagnostics view can show which
// skills would fire for a request, and which of their clauses apply.
import type { ParsedSkill, SkillDiagnosis, TriggerHit } from "./types";

const PHRASE_WEIGHT = 3;
const TERM_WEIGHT = 1;

const CLAUSE_STOP_WORDS = new Set([
  "that", "this", "with", "they", "them", "then", "than", "each", "into",
  "have", "does", "will", "when", "what", "from", "your", "must", "also",
  "same", "other", "which", "could", "should", "never", "always", "avoid",
  "there", "their", "would", "about", "where", "while", "these", "those",
  "thing", "things", "alongside", "before", "after", "under", "every",
]);

/** Content words of a clause, long enough to be meaningful. */
function clauseTerms(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter((w) => w.length >= 5 && !CLAUSE_STOP_WORDS.has(w));
}

/** Crude stemming so "stores" in a request reaches "storage" in a clause. */
function sharesStem(a: string, b: string): boolean {
  return a.length >= 5 && b.length >= 5 && a.slice(0, 4) === b.slice(0, 4);
}


export function diagnose(skill: ParsedSkill, request: string): SkillDiagnosis {
  const q = request.toLowerCase();
  const hits: TriggerHit[] = [];

  for (const phrase of skill.triggerPhrases) {
    const index = q.indexOf(phrase);
    if (index >= 0) hits.push({ kind: "phrase", value: phrase, index });
  }
  for (const term of skill.triggerTerms) {
    const index = q.search(new RegExp(`\\b${term}`));
    if (index >= 0) hits.push({ kind: "term", value: term, index });
  }

  const score = hits.reduce((n, h) => n + (h.kind === "phrase" ? PHRASE_WEIGHT : TERM_WEIGHT), 0);
  const fired = score > 0;

  const hitValues = new Set(hits.flatMap((h) => h.value.split(/\s+/)));
  const requestWords = q.split(/[^a-z]+/).filter(Boolean);
  const relevant = (text: string) =>
    clauseTerms(text).some(
      (t) =>
        hitValues.has(t) ||
        new RegExp(`\\b${t}`).test(q) ||
        requestWords.some((w) => sharesStem(w, t)),
    );

  // A fired skill always flags its ownership questions — they are the gate,
  // not a suggestion. Invariants are flagged when the request touches them,
  // and fall back to the full set so nothing silently disappears.
  const flaggedInvariants = fired
    ? (skill.invariants.filter((c) => relevant(c.text)).length > 0
        ? skill.invariants.filter((c) => relevant(c.text))
        : skill.invariants)
    : [];

  return {
    skill,
    fired,
    score,
    hits: hits.sort((a, b) => a.index - b.index),
    flaggedInvariants,
    flaggedOwnershipQuestions: fired ? skill.ownershipQuestions : [],
  };
}

export function diagnoseAll(skills: ParsedSkill[], request: string): SkillDiagnosis[] {
  return skills.map((s) => diagnose(s, request)).sort((a, b) => b.score - a.score);
}
