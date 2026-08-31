// Minimal-fact / privacy boundary.
//
// Conservative by construction: prefer withholding a candidate over storing
// sensitive material. The absence of a match is NOT proof that nothing
// sensitive was present — that limit is stated, not hidden.

export interface PrivacyVerdict {
  /** Text with matched material replaced by typed placeholders. */
  sanitized: string;
  redacted: boolean;
  /** True when the material is severe enough to withhold the whole candidate. */
  withhold: boolean;
  matchedKinds: string[];
  /** Structural honesty: scanning cannot prove absence. */
  provesAbsence: false;
}

const RULES: ReadonlyArray<{ kind: string; pattern: RegExp; withhold: boolean }> = [
  { kind: "credential", pattern: /\b(?:sk|pk|ghp|gho|sb)[-_][A-Za-z0-9_-]{12,}\b/g, withhold: true },
  { kind: "bearer_token", pattern: /\bey[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{5,}/g, withhold: true },
  { kind: "password", pattern: /\b(?:password|passwd|secret|api[ _-]?key)\s*[:=]\s*\S+/gi, withhold: true },
  { kind: "account_number", pattern: /\b\d{6}[- ]?\d{6,10}\b/g, withhold: true },
  { kind: "email", pattern: /\b[\w.%+-]+@[\w.-]+\.[A-Za-z]{2,}\b/g, withhold: false },
  { kind: "phone", pattern: /\b(?:\+?61|0)[2-478](?:[ -]?\d){8}\b/g, withhold: false },
];

export function screenText(input: string): PrivacyVerdict {
  let sanitized = input;
  const matchedKinds: string[] = [];
  let withhold = false;

  for (const rule of RULES) {
    const re = new RegExp(rule.pattern.source, rule.pattern.flags);
    if (re.test(sanitized)) {
      matchedKinds.push(rule.kind);
      if (rule.withhold) withhold = true;
      sanitized = sanitized.replace(
        new RegExp(rule.pattern.source, rule.pattern.flags),
        `[redacted:${rule.kind}]`,
      );
    }
  }

  return {
    sanitized,
    redacted: matchedKinds.length > 0,
    withhold,
    matchedKinds,
    provesAbsence: false,
  };
}
