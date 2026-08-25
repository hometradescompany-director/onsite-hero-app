// Diamond — run-to-run diff.
//
// Pure comparison of two recorded runs, typically a remediation retest against
// the run that first observed the finding. Preserve the Path applies: a probe
// that was not repeated is reported as 'not retested', never as fixed.

export interface DiffResultRow {
  probe_id: string;
  outcome: string;
  observation?: string | null;
  status_code?: number | null;
  absence_kind?: string | null;
  duration_ms?: number | null;
}

export interface DiffFindingRow {
  id?: string;
  probe_id: string;
  standing: string;
  severity: string;
  title?: string | null;
}

export interface DiffRunSide {
  run: { id: string; started_at?: string | null; status?: string | null; reason?: string | null; target_id?: string | null };
  results: DiffResultRow[];
  findings: DiffFindingRow[];
}

export type ProbeChange =
  | "fixed" // failed before, passes now
  | "regressed" // passed before, fails now
  | "still_failing"
  | "still_passing"
  | "newly_observed" // absent from the baseline
  | "not_retested" // present in the baseline, absent from the retest
  | "inconclusive_now"
  | "refused_now";

export interface ProbeDiff {
  probeId: string;
  before: string | null;
  after: string | null;
  change: ProbeChange;
  /** One plain sentence describing the transition, safe to render as-is. */
  narrative: string;
  observationBefore: string | null;
  observationAfter: string | null;
  statusBefore: number | null;
  statusAfter: number | null;
}

export interface FindingDiff {
  probeId: string;
  title: string | null;
  standingBefore: string | null;
  standingAfter: string | null;
  severityBefore: string | null;
  severityAfter: string | null;
  resolved: boolean;
}

export interface RunDiff {
  baseline: DiffRunSide["run"];
  retest: DiffRunSide["run"];
  sameTarget: boolean;
  probes: ProbeDiff[];
  findings: FindingDiff[];
  summary: {
    fixed: number;
    regressed: number;
    stillFailing: number;
    stillPassing: number;
    newlyObserved: number;
    notRetested: number;
    unresolvedAfter: number;
  };
  /** The single sentence the header shows. */
  verdict: string;
}

const lastByProbe = (rows: DiffResultRow[]) => {
  const m = new Map<string, DiffResultRow>();
  for (const r of rows) m.set(r.probe_id, r);
  return m;
};

const findingByProbe = (rows: DiffFindingRow[]) => {
  const m = new Map<string, DiffFindingRow>();
  for (const r of rows) m.set(r.probe_id, r);
  return m;
};

function classify(before: string | null, after: string | null): ProbeChange {
  if (before === null) return "newly_observed";
  if (after === null) return "not_retested";
  if (after === "refused") return "refused_now";
  if (after === "inconclusive") return "inconclusive_now";
  if (before === "fail" && after === "pass") return "fixed";
  if (before === "pass" && after === "fail") return "regressed";
  if (after === "fail") return "still_failing";
  if (after === "pass") return "still_passing";
  return "inconclusive_now";
}

function narrate(probeId: string, change: ProbeChange, before: string | null, after: string | null): string {
  switch (change) {
    case "fixed":
      return `${probeId} failed in the baseline and passes in the retest — the claimed fix is observed, not assumed.`;
    case "regressed":
      return `${probeId} passed in the baseline and fails now; treat this as a regression introduced between the runs.`;
    case "still_failing":
      return `${probeId} fails in both runs; nothing observable changed.`;
    case "still_passing":
      return `${probeId} passes in both runs.`;
    case "newly_observed":
      return `${probeId} was not present in the baseline, so its '${after}' outcome has no earlier reading to compare against.`;
    case "not_retested":
      return `${probeId} was '${before}' in the baseline and was not repeated in the retest; its current state is unknown, not fixed.`;
    case "refused_now":
      return `${probeId} was refused in the retest, so the retest carries no evidence about it.`;
    default:
      return `${probeId} was inconclusive in the retest; the earlier reading of '${before ?? "none"}' still stands unrefuted.`;
  }
}

export function diffRuns(baseline: DiffRunSide, retest: DiffRunSide): RunDiff {
  const before = lastByProbe(baseline.results);
  const after = lastByProbe(retest.results);
  const probeIds = [...new Set([...before.keys(), ...after.keys()])].sort();

  const probes: ProbeDiff[] = probeIds.map((probeId) => {
    const b = before.get(probeId) ?? null;
    const a = after.get(probeId) ?? null;
    const change = classify(b?.outcome ?? null, a?.outcome ?? null);
    return {
      probeId,
      before: b?.outcome ?? null,
      after: a?.outcome ?? null,
      change,
      narrative: narrate(probeId, change, b?.outcome ?? null, a?.outcome ?? null),
      observationBefore: b?.observation ?? null,
      observationAfter: a?.observation ?? null,
      statusBefore: b?.status_code ?? null,
      statusAfter: a?.status_code ?? null,
    };
  });

  const fb = findingByProbe(baseline.findings);
  const fa = findingByProbe(retest.findings);
  const findingProbes = [...new Set([...fb.keys(), ...fa.keys()])].sort();
  const findings: FindingDiff[] = findingProbes.map((probeId) => {
    const b = fb.get(probeId) ?? null;
    const a = fa.get(probeId) ?? null;
    const standingAfter = a?.standing ?? null;
    return {
      probeId,
      title: a?.title ?? b?.title ?? null,
      standingBefore: b?.standing ?? null,
      standingAfter,
      severityBefore: b?.severity ?? null,
      severityAfter: a?.severity ?? null,
      resolved:
        standingAfter === "verified_fixed" ||
        (b != null && a == null && after.get(probeId)?.outcome === "pass"),
    };
  });

  const count = (c: ProbeChange) => probes.filter((p) => p.change === c).length;
  const summary = {
    fixed: count("fixed"),
    regressed: count("regressed"),
    stillFailing: count("still_failing"),
    stillPassing: count("still_passing"),
    newlyObserved: count("newly_observed"),
    notRetested: count("not_retested"),
    unresolvedAfter: findings.filter((f) => !f.resolved).length,
  };

  const verdict =
    summary.regressed > 0
      ? `${summary.regressed} probe${summary.regressed === 1 ? "" : "s"} regressed between these runs; the retest is not a clean verification.`
      : summary.fixed > 0 && summary.stillFailing === 0
        ? `${summary.fixed} probe${summary.fixed === 1 ? "" : "s"} moved from fail to pass and none still fail in the retested set.`
        : summary.fixed > 0
          ? `${summary.fixed} fixed, ${summary.stillFailing} still failing in the retested set.`
          : summary.stillFailing > 0
            ? `Nothing changed: ${summary.stillFailing} probe${summary.stillFailing === 1 ? "" : "s"} still fail.`
            : "No fail-to-pass transition was observed between these runs.";

  return {
    baseline: baseline.run,
    retest: retest.run,
    sameTarget: (baseline.run.target_id ?? null) === (retest.run.target_id ?? null),
    probes,
    findings,
    summary,
    verdict,
  };
}
