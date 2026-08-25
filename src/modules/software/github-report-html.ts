// Software Hub — human-readable HTML rendering of a GitHub inspection report.
//
// This is a *presentation* of the same payload the JSON export carries: no
// value is computed here that is not already in the report or its diagnostics.
// Masked values keep their markers so a reader can tell "withheld" apart from
// "never observed" (C17).

import type { GithubInstallationReport } from "./github-inspect.functions";
import type { CheckSeverity, DiagnosticsSummary } from "./github-diagnostics";
import { runGithubDiagnostics } from "./github-diagnostics";
import { buildExportPayload } from "./github-redact";

function esc(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const SEVERITY_LABEL: Record<CheckSeverity, string> = {
  blocking: "Blocking",
  attention: "Needs attention",
  advisory: "Advisory",
  clear: "Nothing raised",
};

const STATUS_LABEL: Record<GithubInstallationReport["status"], string> = {
  ok: "Observed",
  "not-linked": "No interface — connection not linked",
  unauthorised: "Refused by GitHub",
  error: "Probe failed",
};

function row(label: string, value: string): string {
  return `<div class="row"><span class="k">${esc(label)}</span><span class="v">${esc(value)}</span></div>`;
}

function renderDiagnostics(d: DiagnosticsSummary): string {
  const findings = d.findings.length
    ? d.findings
        .map(
          (f) => `<article class="finding sev-${esc(f.severity)}">
  <header><span class="badge">${esc(SEVERITY_LABEL[f.severity])}</span><h3>${esc(f.title)}</h3></header>
  <p><b>Observed.</b> ${esc(f.observed)}</p>
  <p><b>Likely means.</b> ${esc(f.inference)}</p>
  ${f.limit ? `<p class="limit"><b>Limits.</b> ${esc(f.limit)}</p>` : ""}
  ${f.remedy ? `<p class="remedy"><b>Next step.</b> ${esc(f.remedy)}</p>` : ""}
</article>`,
        )
        .join("\n")
    : `<p class="muted">No findings were raised.</p>`;

  return `<section>
  <h2>Configuration checks</h2>
  <p class="statement sev-${esc(d.headline)}">${esc(d.statement)}</p>
  ${d.inconclusive ? `<p class="muted">Checks are inconclusive: the report carried no usable interface.</p>` : ""}
  <p class="muted">Blocking ${d.counts.blocking} · Needs attention ${d.counts.attention} · Advisory ${d.counts.advisory}</p>
  ${findings}
</section>`;
}

function renderInstallations(report: GithubInstallationReport): string {
  if (!report.installations.length) {
    return `<section><h2>Installations</h2><p class="muted">No installations were enumerable through this interface. That is an absence of interface, not proof of absence.</p></section>`;
  }
  const items = report.installations
    .map((i) => {
      const perms = i.permissions.length
        ? i.permissions.map((p) => `<li>${esc(p.scope)}: ${esc(p.level)}</li>`).join("")
        : `<li class="muted">none reported</li>`;
      const repos = i.repositories.length
        ? i.repositories
            .map(
              (r) =>
                `<li><code>${esc(r.fullName)}</code>${r.private ? ' <span class="tag">private</span>' : ""}${r.archived ? ' <span class="tag">archived</span>' : ""}</li>`,
            )
            .join("")
        : `<li class="muted">${i.repositoriesEnumerable ? "none visible" : "not enumerable through this interface"}</li>`;
      return `<article class="card">
  <h3>${esc(i.accountLogin)} <span class="muted">(${esc(i.accountType)})</span></h3>
  ${row("App", i.appSlug)}
  ${row("Repository selection", i.repositorySelection)}
  <h4>Permissions</h4><ul>${perms}</ul>
  <h4>Repositories</h4><ul>${repos}</ul>
  ${i.events.length ? `<h4>Events</h4><p class="muted">${esc(i.events.join(", "))}</p>` : ""}
</article>`;
    })
    .join("\n");
  return `<section><h2>Installations</h2>${items}</section>`;
}

function renderProbes(report: GithubInstallationReport): string {
  if (!report.probes.length) return "";
  const rows = report.probes
    .map(
      (p) => `<tr class="${p.ok ? "ok" : "bad"}">
  <td><code>${esc(p.path)}</code></td>
  <td>${esc(p.purpose)}</td>
  <td>${esc(p.status ?? "—")}</td>
  <td>${p.error ? esc(p.error) : "—"}</td>
</tr>`,
    )
    .join("\n");
  return `<section><h2>Probe log</h2><table>
  <thead><tr><th>Path</th><th>Purpose</th><th>Status</th><th>Provider response</th></tr></thead>
  <tbody>${rows}</tbody>
</table></section>`;
}

const STYLE = `
:root { color-scheme: dark; }
* { box-sizing: border-box; }
body { margin:0; padding:32px; background:#080b12; color:#dbe4f0;
  font:14px/1.55 ui-sans-serif,-apple-system,"Segoe UI",Roboto,sans-serif; }
main { max-width: 900px; margin: 0 auto; }
h1 { font-size:22px; margin:0 0 4px; letter-spacing:-0.01em; }
h2 { font-size:15px; text-transform:uppercase; letter-spacing:0.08em; color:#8ea3bf;
  margin:32px 0 12px; border-bottom:1px solid rgba(255,255,255,.08); padding-bottom:6px; }
h3 { font-size:15px; margin:0 0 8px; }
h4 { font-size:12px; text-transform:uppercase; letter-spacing:.06em; color:#8ea3bf; margin:12px 0 4px; }
code, .mono { font-family: ui-monospace,SFMono-Regular,Menlo,monospace; font-size:12.5px; }
.card, .finding { background:rgba(255,255,255,.035); border:1px solid rgba(255,255,255,.08);
  border-radius:12px; padding:16px; margin-bottom:12px; backdrop-filter:blur(8px); }
.row { display:flex; gap:12px; padding:3px 0; }
.k { min-width:190px; color:#8ea3bf; }
.v { font-family: ui-monospace,SFMono-Regular,Menlo,monospace; word-break:break-all; }
.muted { color:#7b8ba3; }
ul { margin:4px 0; padding-left:20px; }
.tag { font-size:10px; text-transform:uppercase; letter-spacing:.06em; color:#8ea3bf;
  border:1px solid rgba(255,255,255,.15); border-radius:999px; padding:1px 6px; }
.badge { font-size:10px; text-transform:uppercase; letter-spacing:.08em; border-radius:999px;
  padding:2px 8px; border:1px solid currentColor; }
.finding header { display:flex; align-items:center; gap:10px; margin-bottom:8px; }
.finding p { margin:4px 0; }
.sev-blocking { color:#ff8b8b; } .sev-attention { color:#ffcd7a; }
.sev-advisory { color:#8fd0ff; } .sev-clear { color:#8ce4b8; }
.finding p, .finding .limit, .finding .remedy { color:#dbe4f0; }
.statement { font-size:15px; }
table { width:100%; border-collapse:collapse; }
th, td { text-align:left; padding:7px 8px; border-bottom:1px solid rgba(255,255,255,.07);
  vertical-align:top; font-size:12.5px; }
th { color:#8ea3bf; text-transform:uppercase; font-size:10.5px; letter-spacing:.07em; }
tr.bad td { background:rgba(255,80,80,.06); }
.notice { border-left:3px solid #8fd0ff; padding:10px 14px; background:rgba(143,208,255,.06);
  border-radius:0 10px 10px 0; margin:16px 0; }
footer { margin-top:40px; color:#66768e; font-size:11.5px; }
@media print { body { background:#fff; color:#111; } .card,.finding { break-inside:avoid; } }
`;

/** Render a standalone, self-contained HTML document for the report. */
export function renderGithubReportHtml(
  report: GithubInstallationReport,
  redact: boolean,
  diagnostics: DiagnosticsSummary = runGithubDiagnostics(report),
): string {
  const payload = buildExportPayload(report, redact) as Record<string, unknown> &
    GithubInstallationReport;
  const generatedAt = String(payload["generatedAt"] ?? new Date().toISOString());
  const body = payload;

  const redaction = redact
    ? `<div class="notice"><b>Redacted export.</b> Identifiers and provider response bodies are masked.
       Values shown as <code>[redacted]</code> or <code>[id:…]</code> were observed but withheld —
       they are not absences. Access findings are unmodified.</div>`
    : `<div class="notice"><b>Full export.</b> Contains numeric ids, repository names and provider response bodies.</div>`;

  const viewer = body.viewer
    ? `${row("Login", body.viewer.login)}${row("Type", body.viewer.type)}${row("Name", body.viewer.name ?? "—")}${row("Id", String(body.viewer.id))}`
    : `<p class="muted">No authenticated identity was observable.</p>`;

  const orgs = body.organisations.length
    ? `<ul>${body.organisations.map((o) => `<li><code>${esc(o.login)}</code>${o.description ? ` — ${esc(o.description)}` : ""}</li>`).join("")}</ul>`
    : `<p class="muted">No organisations were visible through this interface.</p>`;

  return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>GitHub installation report — ${esc(body.focusAccount)}</title>
<style>${STYLE}</style>
</head><body><main>
<h1>GitHub installation report</h1>
<p class="muted mono">Atlas · github-installation-report · focus ${esc(body.focusAccount)}</p>
${redaction}
<section>
  <h2>Observation</h2>
  <div class="card">
    ${row("Status", STATUS_LABEL[body.status])}
    ${row("Statement", body.statement)}
    ${row("Observed at", new Date(body.observedAt).toISOString())}
    ${row("Focus account", body.focusAccount)}
    ${row("Focus found", body.focusFound ? "yes" : "no")}
  </div>
</section>
${renderDiagnostics(diagnostics)}
<section><h2>Authenticated identity</h2><div class="card">${viewer}</div></section>
<section><h2>Organisations</h2><div class="card">${orgs}</div></section>
${renderInstallations(body)}
${renderProbes(body)}
<footer>Generated ${esc(generatedAt)} — read-only observation. Absence of interface is not evidence of absence.</footer>
</main></body></html>`;
}
