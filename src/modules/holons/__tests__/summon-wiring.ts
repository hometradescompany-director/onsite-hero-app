/**
 * Source-level regression for the Holons chat wiring. This is deliberately
 * fail-closed: a new setter reference needs review, not a larger count.
 * The runtime authority predicates and the browser tests remain separate gates.
 */
export function summonWiringViolations(route: string): string[] {
  const allowed: ReadonlyArray<readonly [string, RegExp]> = [
    [
      "state declaration",
      /const\s+\[summoned,\s*setSummoned\]\s*=\s*useState<Persona\s*\|\s*null>\(null\)/g,
    ],
    ["Alice address shortcut", /if\s*\(chat\s*===\s*"alice"\)\s*setSummoned\(ALICE_PERSONA\)/g],
    ["close reset", /const\s+closeChat\s*=\s*\(\)\s*=>\s*\{\s*setSummoned\(null\)/g],
    ["Alice permanent entry", /<TalkToAliceEntry\s+onTalk=\{setSummoned\}\s*\/>/g],
    ["Alice search button", /onClick=\{\(\)\s*=>\s*setSummoned\(ALICE_PERSONA\)\}/g],
    [
      "registered portrait",
      /<PortraitFrame\s+key=\{persona\.slug\}\s+persona=\{persona\}\s+eager=\{index\s*<\s*5\}\s+onSummon=\{setSummoned\}\s*\/>/g,
    ],
  ];
  const violations: string[] = [];
  let remaining = route;
  for (const [label, pattern] of allowed) {
    const matches = Array.from(remaining.matchAll(pattern));
    if (matches.length !== 1) violations.push(label + ": expected exactly one approved reference");
    remaining = remaining.replace(pattern, "");
  }
  if (/\bsetSummoned\b/.test(remaining)) violations.push("unexpected summon setter reference");
  return violations;
}
