// Diamond — printable pre-publication assessment report.
//
// Presentation only: every value rendered here already exists in the run
// record, its probe results, its findings, its refusals or its event trail.
// Nothing is inferred, and absence is never rendered as a pass.

import type { FindingSeverity, ProbeResult } from "../types";
import { PROBE_BY_ID } from "./probes";

export interface ReportRunDetail {
  run: {
    id: string;
    tier: string;
    reason: string;
    status: string;
    started_at: string;
    finished_at: string | null;
    requests_issued: number | null;
    abort_reason: string | null;
    envelope?: Record<string, unknown> | null;
  };
  target: { id: string; label: string; include_hosts: string[]; exclude_hosts: string[] } | null;
  attestations: {
    id: string;
    basis: string;
    statement: string;
    attested_at: string;
    expires_at: string;
    revoked_at: string | null;
  }[];
  results: {
    probe_id: string;
    outcome: string;
    observation: string;
    method: string;
    status_code: number | null;
    absence_kind: string | null;
    duration_ms: number | null;
  }[];
  findings: {
    id: string;
    probe_id: string;
    standing: string;
    severity: string;
    confidence: number;
    title: string;
    observation: string;
    remediation: string;
    reproduction: string | null;
    /** Retest records, oldest-first. Preserved even when outcome is fail/inconclusive. */
    retests?: {
      retest_run_id: string;
      retest_at: string;
      outcome: string;
      observation: string;
      notes?: string;
    }[];
  }[];
  refusals: { intent: string; tier: string; constrained: string; reason: string; refusals: string[]; created_at: string }[];
  events: { name: string; occurred_at: string; payload: unknown }[];
}

export interface PrePublicationReport {
  origin: string;
  generatedAt: string;
  readiness: "ready_to_publish" | "blocked";
  reason: string;
  blockers: { probeId: string; severity: FindingSeverity; observation: string; remediation: string }[];
  advisories: { probeId: string; severity: FindingSeverity; observation: string; remediation: string }[];
  results: ProbeResult[];
  refusals: string[];
  operator: { userId: string; roles: string[] };
  /** Optional recent run history, for the provenance section. */
  runs?: ReportRunDetail[];
}

function esc(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const OUTCOME_LABEL: Record<string, string> = {
  pass: "Held",
  fail: "Did not hold",
  inconclusive: "Inconclusive",
  refused: "Refused",
  aborted: "Aborted",
};

function row(k: string, v: unknown): string {
  return `<div class="row"><span class="k">${esc(k)}</span><span class="v">${esc(v)}</span></div>`;
}

function renderEntries(
  title: string,
  entries: PrePublicationReport["blockers"],
  emptyText: string,
): string {
  const body = entries.length
    ? entries
        .map(
          (e) => `<article class="finding sev-${esc(e.severity)}">
  <header><span class="badge">${esc(e.severity)}</span><h3>${esc(PROBE_BY_ID.get(e.probeId as never)?.title ?? e.probeId)}</h3></header>
  <p><b>Observed.</b> ${esc(e.observation)}</p>
  <p class="remedy"><b>Next step.</b> ${esc(e.remediation)}</p>
  <p class="muted">Probe ${esc(e.probeId)}</p>
</article>`,
        )
        .join("\n")
    : `<p class="muted">${esc(emptyText)}</p>`;
  return `<section><h2>${esc(title)}</h2>${body}</section>`;
}

function renderResults(results: ProbeResult[]): string {
  if (results.length === 0) return `<section><h2>Probe results</h2><p class="muted">No probe issued a request.</p></section>`;
  const rows = results
    .map((r) => {
      const probe = PROBE_BY_ID.get(r.probeId);
      return `<tr class="o-${esc(r.outcome)}">
  <td>${esc(probe?.title ?? r.probeId)}<div class="muted">${esc(r.probeId)}</div></td>
  <td>${esc(OUTCOME_LABEL[r.outcome] ?? r.outcome)}</td>
  <td>${esc(r.status ?? (r.absenceKind ? `absent · ${r.absenceKind}` : "—"))}</td>
  <td>${esc(r.observation)}</td>
</tr>`;
    })
    .join("\n");
  return `<section><h2>Probe results</h2>
<table><thead><tr><th>Check</th><th>Outcome</th><th>Response</th><th>Observation</th></tr></thead><tbody>${rows}</tbody></table></section>`;
}

function renderRun(detail: ReportRunDetail): string {
  const att = detail.attestations
    .map(
      (a) => `<div class="att"><b>${esc(a.basis.replace(/_/g, " "))}</b> — ${esc(a.statement)}
  <div class="muted">attested ${esc(a.attested_at)} · expires ${esc(a.expires_at)}${a.revoked_at ? ` · revoked ${esc(a.revoked_at)}` : ""}</div></div>`,
    )
    .join("\n");
  const refs = detail.refusals.length
    ? `<ul>${detail.refusals
        .map((r) => `<li><b>${esc(r.intent)} · ${esc(r.tier)}</b> (constrained: ${esc(r.constrained)}) — ${esc(r.reason)}</li>`)
        .join("")}</ul>`
    : `<p class="muted">Nothing was refused during this run.</p>`;
  const events = detail.events.length
    ? `<ul>${detail.events.map((e) => `<li>${esc(e.occurred_at)} — ${esc(e.name)}</li>`).join("")}</ul>`
    : `<p class="muted">No events were recorded against this run.</p>`;
  return `<section class="run"><h2>Run ${esc(detail.run.id.slice(0, 8))}</h2>
${row("Target", detail.target?.label ?? "—")}
${row("Hosts in scope", (detail.target?.include_hosts ?? []).join(", ") || "—")}
${row("Tier", detail.run.tier)}
${row("Reason", detail.run.reason)}
${row("Status", detail.run.status + (detail.run.abort_reason ? ` · ${detail.run.abort_reason}` : ""))}
${row("Requests issued", detail.run.requests_issued ?? 0)}
${row("Started", detail.run.started_at)}
${row("Finished", detail.run.finished_at ?? "—")}
<h3>Operator attestations</h3>${att || `<p class="muted">No attestation is recorded for this target.</p>`}
<h3>Refusals</h3>${refs}
<h3>Provenance</h3>${events}
${renderRunFindings(detail.findings)}
</section>`;
}

function renderRunFindings(findings: ReportRunDetail["findings"]): string {
  if (!findings.length) return `<h3>Findings</h3><p class="muted">No findings recorded against this run.</p>`;
  const rows = findings
    .map((f) => {
      const retestHtml =
        f.retests && f.retests.length > 0
          ? `<ul class="retests">${f.retests
              .map(
                (r) =>
                  `<li class="retest-${esc(r.outcome)}"><b>${esc(r.outcome)}</b> — ${esc(r.observation)} <span class="muted">(${esc(r.retest_at.slice(0, 10))}${r.notes ? ` · ${esc(r.notes)}` : ""})</span></li>`,
              )
              .join("")}</ul>`
          : `<p class="muted">No retest evidence recorded.</p>`;
      return `<article class="finding sev-${esc(f.severity)}">
  <header>
    <span class="badge">${esc(f.severity)}</span>
    <h3>${esc(f.title)}</h3>
    <span class="badge standing-${esc(f.standing)}">${esc(f.standing.replace(/_/g, " "))}</span>
  </header>
  <p><b>Observed.</b> ${esc(f.observation)}</p>
  <p class="remedy"><b>Remediation.</b> ${esc(f.remediation)}</p>
  <p class="muted">Probe ${esc(f.probe_id)} · confidence ${esc(Math.round(f.confidence * 100))}%</p>
  <details><summary class="muted">Retest evidence (${f.retests?.length ?? 0})</summary>${retestHtml}</details>
</article>`;
    })
    .join("\n");
  return `<h3>Findings (${findings.length})</h3>${rows}`;
}

export function buildDiamondReportHtml(report: PrePublicationReport): string {
  const verdictClass = report.readiness === "ready_to_publish" ? "ready" : "blocked";
  const verdictLabel = report.readiness === "ready_to_publish" ? "Ready to publish" : "Publication blocked";
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Diamond pre-publication assessment — ${esc(report.origin)}</title>
<style>
  :root { color-scheme: light; }
  * { box-sizing: border-box; }
  body { margin: 0; padding: 32px; font: 14px/1.5 ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, sans-serif; color: #10151c; background: #fff; }
  h1 { font-size: 22px; margin: 0 0 4px; }
  h2 { font-size: 15px; text-transform: uppercase; letter-spacing: .12em; margin: 28px 0 8px; color: #3a4756; }
  h3 { font-size: 13px; margin: 16px 0 6px; }
  .muted { color: #6b7785; }
  .verdict { margin-top: 16px; padding: 14px 16px; border-radius: 12px; border: 1px solid; font-weight: 600; }
  .verdict.ready { background: #eefaf1; border-color: #9ad9ae; color: #14663a; }
  .verdict.blocked { background: #fdecec; border-color: #e3a5a5; color: #8c1c1c; }
  .row { display: flex; gap: 12px; padding: 4px 0; border-bottom: 1px solid #eef1f4; }
  .row .k { flex: 0 0 180px; color: #6b7785; }
  .row .v { flex: 1; word-break: break-word; }
  table { width: 100%; border-collapse: collapse; font-size: 12.5px; }
  th, td { text-align: left; padding: 6px 8px; border-bottom: 1px solid #eef1f4; vertical-align: top; }
  th { color: #6b7785; text-transform: uppercase; font-size: 10.5px; letter-spacing: .1em; }
  tr.o-fail td { background: #fdf3f3; }
  .finding { border: 1px solid #e6eaef; border-left-width: 4px; border-radius: 10px; padding: 10px 12px; margin: 8px 0; }
  .finding header { display: flex; align-items: center; gap: 8px; }
  .finding h3 { margin: 0; }
  .badge { font-size: 10.5px; text-transform: uppercase; letter-spacing: .1em; border: 1px solid #cfd6de; border-radius: 999px; padding: 1px 8px; }
  .standing-verified_fixed { background: #eefaf1; border-color: #9ad9ae; color: #14663a; }
  .standing-remediated, .standing-remediation_pending { background: #fffbea; border-color: #f0c050; color: #7a5000; }
  .standing-confirmed_vulnerability { background: #fdecec; border-color: #e3a5a5; color: #8c1c1c; }
  .retest-pass { color: #14663a; }
  .retest-fail { color: #8c1c1c; }
  .retest-inconclusive { color: #7a5000; }
  ul.retests { margin: 4px 0; padding-left: 16px; font-size: 12px; }
  details summary { cursor: pointer; }
  .sev-critical, .sev-high { border-left-color: #c0392b; }
  .sev-medium { border-left-color: #d68910; }
  .sev-low, .sev-info { border-left-color: #7f8c8d; }
  .att { padding: 6px 0; border-bottom: 1px solid #eef1f4; }
  .run { break-inside: avoid; }
  footer { margin-top: 32px; font-size: 11.5px; color: #6b7785; border-top: 1px solid #eef1f4; padding-top: 10px; }
  @media print { body { padding: 0; } h2 { break-after: avoid; } }
</style></head>
<body>
<h1>Diamond pre-publication assessment</h1>
<p class="muted">${esc(report.origin)} · generated ${esc(report.generatedAt)}</p>
<div class="verdict ${verdictClass}">${esc(verdictLabel)} — ${esc(report.reason)}</div>

<section><h2>Assessment envelope</h2>
${row("Origin", report.origin)}
${row("Consequence tier", "passive_observation (read-only)")}
${row("Operator", report.operator.userId)}
${row("Operator roles", report.operator.roles.join(", ") || "—")}
${row("Probes issued", report.results.length)}
${row("Blockers", report.blockers.length)}
${row("Advisories", report.advisories.length)}
</section>

${renderEntries("Publication blockers", report.blockers, "No exposure-grade finding stands against this origin.")}
${renderEntries("Advisories", report.advisories, "No advisories were raised.")}
${renderResults(report.results)}

<section><h2>Refusals during this assessment</h2>
${
  report.refusals.length
    ? `<ul>${report.refusals.map((r) => `<li>${esc(r)}</li>`).join("")}</ul>`
    : `<p class="muted">Nothing was refused.</p>`
}
</section>

${(report.runs ?? []).map(renderRun).join("\n")}

<footer>
  Diamond is the security specialisation of the Threshold Guardian. This assessment is passive and reversible: single GET
  requests, no response bodies retained, no state altered. A held check evidences a response, not the absence of every
  other explanation — this report is evidence, not a guarantee.
</footer>
</body></html>`;
}

export function reportFilename(origin: string, generatedAt: string): string {
  const host = (() => {
    try {
      return new URL(origin).hostname;
    } catch {
      return "atlas";
    }
  })();
  return `diamond-prepublication-${host}-${generatedAt.slice(0, 10)}.html`;
}
