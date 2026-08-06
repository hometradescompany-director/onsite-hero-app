// Line-level unified diff between two diagnostics payloads, used by the
// "Download diff" control in the payload preview panel.

function lcsTable(a: string[], b: string[]): number[][] {
  const table: number[][] = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      table[i][j] = a[i] === b[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
    }
  }
  return table;
}

/** Classic LCS diff producing " ", "-" and "+" prefixed lines. */
export function diffLines(previous: string[], current: string[]): string[] {
  const table = lcsTable(previous, current);
  const out: string[] = [];
  let i = 0;
  let j = 0;
  while (i < previous.length && j < current.length) {
    if (previous[i] === current[j]) {
      out.push(` ${previous[i]}`);
      i++;
      j++;
    } else if (table[i + 1][j] >= table[i][j + 1]) {
      out.push(`-${previous[i]}`);
      i++;
    } else {
      out.push(`+${current[j]}`);
      j++;
    }
  }
  while (i < previous.length) out.push(`-${previous[i++]}`);
  while (j < current.length) out.push(`+${current[j++]}`);
  return out;
}

export type PayloadDiff = {
  text: string;
  added: number;
  removed: number;
  identical: boolean;
};

/** Build a unified-style diff document comparing a previous run payload to the current preview. */
export function buildPayloadDiff(
  previous: unknown,
  current: unknown,
  labels: { previous: string; current: string },
): PayloadDiff {
  const prevLines = JSON.stringify(previous, null, 2).split("\n");
  const currLines = JSON.stringify(current, null, 2).split("\n");
  const body = diffLines(prevLines, currLines);
  const added = body.filter((l) => l.startsWith("+")).length;
  const removed = body.filter((l) => l.startsWith("-")).length;
  const header = [
    `--- previous: ${labels.previous}`,
    `+++ current:  ${labels.current}`,
    `@@ ${removed} removed, ${added} added @@`,
  ];
  return {
    text: [...header, ...body].join("\n") + "\n",
    added,
    removed,
    identical: added === 0 && removed === 0,
  };
}
