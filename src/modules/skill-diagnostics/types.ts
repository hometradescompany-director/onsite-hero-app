// Skill Diagnostics — types.
//
// This module makes skill selection inspectable. It does not run the agent's
// retrieval engine; it reads the same SKILL.md files the engine reads and
// replays the trigger match locally so a human can see WHY a skill fired and
// WHICH clauses of it apply to a given request.

export interface SkillClause {
  /** Section heading the clause was found under, e.g. "Invariants". */
  section: string;
  /** Clause text, markdown stripped. */
  text: string;
}

export interface ParsedSkill {
  name: string;
  description: string;
  source: string;
  /** Explicit quoted trigger phrases from the description. */
  triggerPhrases: string[];
  /** Single-word trigger stems derived from the description. */
  triggerTerms: string[];
  invariants: SkillClause[];
  ownershipQuestions: SkillClause[];
  /** Every "## " heading in the body, in order. */
  sections: string[];
}

export interface TriggerHit {
  kind: "phrase" | "term";
  value: string;
  /** Offset of the match in the (lowercased) request. */
  index: number;
}

export interface SkillDiagnosis {
  skill: ParsedSkill;
  fired: boolean;
  /** Sum of hit weights; phrases weigh more than bare terms. */
  score: number;
  hits: TriggerHit[];
  flaggedInvariants: SkillClause[];
  flaggedOwnershipQuestions: SkillClause[];
}
