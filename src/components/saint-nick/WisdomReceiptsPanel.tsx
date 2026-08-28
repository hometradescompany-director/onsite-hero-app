// Holon-facing Saint Nick wisdom receipts + reconciliation audit lens.
// Read-only. No persistence, no mutation, no conversational surface.

import { useMemo, useState } from "react";
import {
  buildReceiptsAudit,
  type AuditRecipient,
  type ReceiptOutcome,
} from "@/modules/saint-nick/lib/receipts-audit";

const OUTCOME_LABEL: Record<ReceiptOutcome, string> = {
  accepted: "Accepted",
  deferred: "Deferred",
  rejected: "Rejected with reason",
  outstanding: "Outstanding",
  not_applicable: "Not applicable",
};

const OUTCOME_CLASS: Record<ReceiptOutcome, string> = {
  accepted: "border-primary/50 bg-primary/10 text-primary",
  deferred: "border-border/60 bg-card/40 text-muted-foreground",
  rejected: "border-destructive/50 bg-destructive/10 text-destructive",
  outstanding: "border-border/60 bg-card/40 text-foreground",
  not_applicable: "border-border/40 bg-card/20 text-muted-foreground",
};

function Chip({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <span
      className={`inline-flex items-center rounded-lg border px-2 py-1 text-[11px] font-medium ${className || "border-border/60 text-muted-foreground"}`}
    >
      {children}
    </span>
  );
}

function RecipientDetail({ recipient }: { recipient: AuditRecipient }) {
  return (
    <div className="space-y-3" data-testid={`receipt-detail-${recipient.recipientId}`}>
      <div className="flex flex-wrap gap-2">
        <Chip>{recipient.sectorTitle}</Chip>
        <Chip className="border-border/60 text-foreground">Standing: {recipient.standing}</Chip>
        <Chip className={OUTCOME_CLASS[recipient.outcome]}>{OUTCOME_LABEL[recipient.outcome]}</Chip>
        <Chip>Delivery state: {recipient.deliveryState}</Chip>
      </div>

      <p className="text-[12px] leading-snug text-muted-foreground">{recipient.note}</p>
      <p className="text-[12px] leading-snug" data-testid="outcome-reason">
        <span className="font-semibold">Outcome reason: </span>
        {recipient.outcomeReason}
      </p>

      <section className="space-y-2">
        <h4 className="text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
          Routed gift facets ({recipient.granted.length})
        </h4>
        {recipient.granted.length === 0 ? (
          <p className="text-[12px] text-muted-foreground">
            No facet was routed to this identity.
          </p>
        ) : (
          recipient.granted.map((facet) => (
            <article
              key={facet.facet}
              className="space-y-1.5 rounded-xl border border-border/60 bg-card/30 p-3"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[12px] font-semibold">{facet.facet}</span>
                <Chip>form: {facet.form}</Chip>
                <Chip>standing: {facet.standing}</Chip>
              </div>
              <p className="text-[12px] leading-snug text-muted-foreground">{facet.payload}</p>
              <p className="text-[11px] text-muted-foreground">{facet.routingReason}</p>
              <ul className="space-y-0.5 text-[11px] text-muted-foreground">
                {facet.sources.map((s) => (
                  <li key={`${s.kind}:${s.id}`}>
                    Source · {s.kind} · {s.id} · observed {s.observedAt}
                    {s.note ? ` · ${s.note}` : ""}
                  </li>
                ))}
              </ul>
              {facet.uncertainties.length ? (
                <p className="text-[11px] text-muted-foreground">
                  <span className="font-semibold">Uncertainties: </span>
                  {facet.uncertainties.join(" · ")}
                </p>
              ) : null}
              {facet.contradictions.length ? (
                <p className="text-[11px] text-destructive" data-testid="contradiction">
                  <span className="font-semibold">Contradictions: </span>
                  {facet.contradictions.join(" · ")}
                </p>
              ) : null}
            </article>
          ))
        )}
      </section>

      <section className="space-y-2">
        <h4 className="text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
          Withheld facets ({recipient.withheld.length})
        </h4>
        {recipient.withheld.length === 0 ? (
          <p className="text-[12px] text-muted-foreground">Nothing was withheld.</p>
        ) : (
          <ul className="space-y-1.5">
            {recipient.withheld.map((w) => (
              <li
                key={w.facet}
                className="rounded-xl border border-border/60 bg-card/20 p-3 text-[12px] leading-snug"
              >
                <span className="font-semibold">{w.facet}</span> — <em>{w.reason}</em>.{" "}
                {w.explanation}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export function WisdomReceiptsPanel() {
  const audit = useMemo(() => buildReceiptsAudit(), []);
  const [selected, setSelected] = useState<string | null>(null);

  return (
    <div className="space-y-5" data-testid="wisdom-receipts">
      <div className="glass space-y-2 rounded-2xl p-4">
        <h2 className="text-sm font-semibold">Saint Nick wisdom receipts</h2>
        <p className="text-[12px] leading-snug text-muted-foreground">{audit.disclaimer}</p>
        <p className="text-[12px] font-semibold leading-snug" data-testid="authority-statement">
          Delivery is not activation. Receiving a gift does not make a template evidence-bearing,
          advisory or agentic, and authority remains unchanged.
        </p>
      </div>

      <section className="glass space-y-3 rounded-2xl p-4">
        <h3 className="text-sm font-semibold">External source registration</h3>
        {audit.sourceRegistrations.map((source) => (
          <div key={source.sourceId} className="space-y-2" data-testid="source-registration">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[12px] font-semibold">{source.title}</span>
              <Chip className="border-primary/50 bg-primary/10 text-primary">{source.state}</Chip>
              <Chip>payload not mounted</Chip>
            </div>
            <p className="text-[12px] leading-snug text-muted-foreground">{source.statement}</p>
            <ul className="space-y-1 text-[11px] text-muted-foreground">
              {source.books.map((book) => (
                <li key={book.fixtureId}>
                  <span className="font-semibold text-foreground">{book.business}</span> ·{" "}
                  {book.fixtureId} · {book.periodStart}–{book.periodEnd} · seed{" "}
                  {book.deterministicSeed} · {book.counts.jobs} jobs · {book.counts.invoices}{" "}
                  invoices · {book.counts.photoEvidenceRows} photo evidence rows ·{" "}
                  {book.counts.personHours} person-hours
                </li>
              ))}
            </ul>
            <ul className="space-y-0.5 text-[11px] text-muted-foreground">
              {source.history.map((h) => (
                <li key={h.at}>
                  {h.at.slice(0, 10)} · {h.state} — {h.note}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>

      {audit.packages.map((pkg) => (
        <section key={pkg.packageId} className="glass space-y-3 rounded-2xl p-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-semibold">{pkg.title}</h3>
              <Chip>{pkg.packageId}</Chip>
              <Chip
                className={
                  pkg.eligible
                    ? "border-primary/50 bg-primary/10 text-primary"
                    : "border-destructive/50 bg-destructive/10 text-destructive"
                }
              >
                {pkg.eligible ? "Accepted · eligible" : "Refused before routing"}
              </Chip>
            </div>
            <p className="text-[12px] leading-snug text-muted-foreground">{pkg.origin}</p>
          </div>

          {pkg.refusals.length ? (
            <ul className="space-y-1.5" data-testid="refusals">
              {pkg.refusals.map((r, i) => (
                <li
                  key={`${r.code}-${r.facet ?? i}`}
                  className="rounded-xl border border-destructive/40 bg-destructive/5 p-3 text-[12px] leading-snug"
                >
                  <span className="font-semibold">{r.code}</span>
                  {r.facet ? ` · ${r.facet}` : ""} — {r.reason}
                </li>
              ))}
            </ul>
          ) : null}

          {pkg.recipients.length ? (
            <div className="flex flex-wrap gap-2">
              {pkg.recipients.map((r) => {
                const id = `${pkg.packageId}:${r.recipientId}`;
                const isOpen = selected === id;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={isOpen}
                    onClick={() => setSelected(isOpen ? null : id)}
                    className={`min-h-11 rounded-xl border px-3 py-2 text-[12px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                      isOpen
                        ? "border-primary/50 bg-primary/10 text-primary"
                        : "border-border/60 text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {r.name} · {OUTCOME_LABEL[r.outcome]}
                  </button>
                );
              })}
            </div>
          ) : null}

          {pkg.recipients
            .filter((r) => selected === `${pkg.packageId}:${r.recipientId}`)
            .map((r) => (
              <div
                key={r.recipientId}
                className="rounded-2xl border border-border/60 bg-card/20 p-4"
              >
                <div className="mb-3 flex items-start justify-between gap-3">
                  <h4 className="text-sm font-semibold">{r.name}</h4>
                  <button
                    type="button"
                    onClick={() => setSelected(null)}
                    aria-label="Close receipt details"
                    className="min-h-11 min-w-11 rounded-xl border border-border/60 px-3 py-1.5 text-[11px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    Close
                  </button>
                </div>
                <RecipientDetail recipient={r} />
              </div>
            ))}

          {pkg.notes.map((note) => (
            <p key={note} className="text-[11px] leading-snug text-muted-foreground">
              {note}
            </p>
          ))}
        </section>
      ))}
    </div>
  );
}
