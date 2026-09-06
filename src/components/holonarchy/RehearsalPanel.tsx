// Migration rehearsal — read-only projection.
//
// This screen owns no data. It offers no execute, approve, migrate, publish or
// deploy control, and every after-state it shows is labelled NOT IMPLEMENTED.
import { HtcCard, SectionHeader } from "@/components/htc";
import { Chip, FieldValue, KV } from "@/components/software/primitives";
import { rehearsal } from "@/modules/holonarchy";
import { cn } from "@/lib/utils";

const OUTCOME_TONE: Record<string, string> = {
  safe_for_later_review: "text-emerald-400 border-emerald-500/30 bg-emerald-500/10",
  deferred: "text-muted-foreground",
  rejected_with_reason: "text-rose-400 border-rose-500/30 bg-rose-500/10",
  unresolved: "text-amber-400 border-amber-500/30 bg-amber-500/10",
};

function label(v: string) {
  return v.replace(/_/g, " ").toLowerCase();
}

function Stat({ n, caption }: { n: number; caption: string }) {
  return (
    <div className="rounded-md border border-border/60 bg-muted/30 px-2 py-1.5">
      <p className="text-[15px] font-semibold leading-none">{n}</p>
      <p className="mt-1 text-[10px] uppercase tracking-wider text-muted-foreground">{caption}</p>
    </div>
  );
}

export function RehearsalPanel() {
  const run = rehearsal.rehearseMigration({ rehearsedAt: rehearsal.DEMONSTRATION_REHEARSAL_AT });

  return (
    <div className="space-y-6">
      <SectionHeader eyebrow="Inspection only — nothing here executes" title="Migration rehearsal preflight" />

      <HtcCard variant="glass" className="space-y-3 p-4">
        <p className="text-[12px] leading-snug text-muted-foreground">
          {rehearsal.REHEARSAL_NAME} {rehearsal.REHEARSAL_VERSION} ({run.mode}), run{" "}
          {run.rehearsalRunId}. This is a <em>preflight</em>: each proposed item is evaluated
          against one immutable snapshot of the current graph. {run.postStateSimulation.statement} It
          determines what Atlas <em>could</em> safely review later. It reads no database,
          emits nothing, and cannot authorise execution — which is why no receipt may be marked
          "accepted". Deleting this output leaves the canonical graphs and the ledger unchanged.
        </p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat n={run.outcomeCounts.safe_for_later_review} caption="Safe for later review" />
          <Stat n={run.outcomeCounts.deferred} caption="Deferred" />
          <Stat n={run.outcomeCounts.rejected_with_reason} caption="Rejected" />
          <Stat n={run.outcomeCounts.unresolved} caption="Unresolved" />
        </div>
      </HtcCard>

      <section className="space-y-2">
        <SectionHeader eyebrow={`${run.fixtureCoverage.locatedCount}/${run.fixtureCoverage.expectedCount} located`} title="Fixture coverage" />
        <p className="text-[11.5px] text-muted-foreground">{run.fixtureCoverage.statement}</p>
        {run.fixtureCoverage.entries.map((f) => (
          <HtcCard key={f.fixtureRef} variant="quiet" className="space-y-1.5 p-3">
            <div className="flex flex-wrap items-center gap-2">
              <p className="min-w-0 flex-1 text-[12.5px] font-semibold">{f.expectedIdentity}</p>
              <Chip className="font-mono">{f.fixtureRef}</Chip>
              <Chip className={cn(f.located ? "" : "text-amber-400 border-amber-500/30 bg-amber-500/10")}>
                {label(f.registrationState)}
              </Chip>
            </div>
            <p className="text-[11.5px] text-muted-foreground">{f.shape}</p>
            {f.typedAbsence && (
              <p className="text-[11px] text-amber-300/90">
                Typed absence ({f.typedAbsence.absence}): {f.typedAbsence.statement}
              </p>
            )}
            {f.discrepancies.map((d) => (
              <p key={d} className="text-[11px] text-muted-foreground">— {d}</p>
            ))}
          </HtcCard>
        ))}
      </section>

      <section className="space-y-2">
        <SectionHeader eyebrow={`${run.ordering.ordered.length} ordered · ${run.ordering.unordered.length} unordered`} title="Migration order" />
        {run.ordering.refusedToOrder && (
          <p className="text-[11.5px] text-amber-400">
            A dependency cycle was found. The cycle is preserved as a contradiction and no ordering
            was invented.
          </p>
        )}
        {[...run.ordering.ordered, ...run.ordering.unordered].map((o) => (
          <HtcCard key={o.migrationItemId} variant="quiet" className="space-y-1 p-3">
            <div className="flex flex-wrap items-center gap-2">
              <Chip className="font-mono">{o.position ?? "—"}</Chip>
              <p className="min-w-0 flex-1 text-[12.5px] font-semibold">{o.migrationItemId}</p>
              <Chip>{o.independentlyReversible ? "reversible" : "not independently reversible"}</Chip>
            </div>
            <p className="text-[11.5px] text-muted-foreground">{o.note}</p>
            <div className="grid gap-2 sm:grid-cols-2">
              <KV label="Prerequisites">
                <p className="text-[11px] text-muted-foreground">{o.prerequisites.join(", ") || "None."}</p>
              </KV>
              <KV label="Dependants">
                <p className="text-[11px] text-muted-foreground">{o.dependants.join(", ") || "None."}</p>
              </KV>
              <KV label="Blocking contradictions">
                <p className="text-[11px] text-muted-foreground">{o.blockingContradictions.join(", ") || "None."}</p>
              </KV>
              <KV label="Blocking typed absences">
                <p className="text-[11px] text-muted-foreground">{o.blockingTypedAbsences.join(", ") || "None."}</p>
              </KV>
            </div>
          </HtcCard>
        ))}
      </section>

      <section className="space-y-2">
        <SectionHeader eyebrow={`${run.receipts.length} receipts`} title="Rehearsal receipts" />
        {run.receipts.map((r) => (
          <HtcCard key={r.receiptId} variant="glass" className="space-y-2 p-4">
            <div className="flex flex-wrap items-start gap-2">
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-semibold">{r.migrationItemId}</p>
                <p className="text-[10px] font-mono text-muted-foreground">{r.receiptId}</p>
              </div>
              <Chip className={cn(OUTCOME_TONE[r.outcome])}>{label(r.outcome)}</Chip>
              <Chip>{label(r.classification)}</Chip>
              <Chip>risk {r.runtimeRisk}</Chip>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <KV label="Current truth owner">
                <FieldValue field={r.currentTruthOwner} />
              </KV>
              <KV label="Proposed truth owner">
                <FieldValue field={r.proposedTruthOwner} />
              </KV>
              <KV label="Authority before → after">
                <p className="text-[11.5px] text-muted-foreground">
                  {label(r.authorityBefore)} → {label(r.authorityAfter)}
                </p>
              </KV>
              <KV label="Observable benefit">
                <p className="text-[11.5px] text-muted-foreground">{r.observableBenefit}</p>
              </KV>
              <KV label="Validation method">
                <p className="text-[11.5px] text-muted-foreground">{r.validationMethod}</p>
              </KV>
              <KV label="Rollback method">
                <p className="text-[11.5px] text-muted-foreground">{r.rollbackMethod}</p>
              </KV>
            </div>

            {r.withheldReasons.length > 0 && (
              <KV label="Withheld reasons">
                <ul className="space-y-0.5">
                  {r.withheldReasons.map((w) => (
                    <li key={w.code} className="text-[11.5px] text-amber-300/90">
                      {label(w.code)} ({w.disposition}) — {w.reason}
                    </li>
                  ))}
                </ul>
              </KV>
            )}

            {r.mustNotBeSupersededByChecks.length > 0 && (
              <KV label="Supersession checks">
                <ul className="space-y-0.5">
                  {r.mustNotBeSupersededByChecks.map((c) => (
                    <li key={c.claimId} className="text-[11px] text-muted-foreground">
                      {c.claimId}: {c.held ? "held" : "violated"} — {c.protectedAgainst}
                    </li>
                  ))}
                </ul>
              </KV>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <KV label="Before">
                <p className="text-[11px] text-muted-foreground">
                  {r.projections.before.relationshipEdges.length} edges ·{" "}
                  {r.projections.before.capabilityOwnership.length} capabilities ·{" "}
                  {r.projections.before.contradictionCount} contradictions ·{" "}
                  {r.projections.before.orphanCount} orphans
                </p>
              </KV>
              <KV label={r.projections.after.label ?? "After"}>
                <p className="text-[11px] text-muted-foreground">
                  {r.projections.after.relationshipEdges.length} edges ·{" "}
                  {r.projections.after.capabilityOwnership.length} capabilities ·{" "}
                  {r.projections.after.contradictionCount} contradictions ·{" "}
                  {r.projections.after.orphanCount} orphans
                </p>
              </KV>
            </div>

            <KV label="Expected transformations (not implemented)">
              <ul className="space-y-0.5">
                {r.expectedTransformations.map((t) => (
                  <li key={t} className="text-[11.5px] text-muted-foreground">— {t}</li>
                ))}
              </ul>
            </KV>

            {r.typedAbsences.length > 0 && (
              <KV label="Typed absences">
                <ul className="space-y-0.5">
                  {r.typedAbsences.map((a) => (
                    <li key={a.subject} className="text-[11px] text-amber-300/90">
                      {a.subject} ({a.absence}) — {a.statement}
                    </li>
                  ))}
                </ul>
              </KV>
            )}
          </HtcCard>
        ))}
      </section>

      <section className="space-y-2">
        <SectionHeader eyebrow={`${run.orphans.length} findings`} title="Orphan and collision findings" />
        <p className="text-[11.5px] text-muted-foreground">
          Reported, never repaired. Repair requires its own authorised pass.
        </p>
        {run.orphans.map((o, i) => (
          <HtcCard key={`${o.kind}.${o.subject}.${i}`} variant="quiet" className="space-y-1 p-3">
            <div className="flex flex-wrap items-center gap-2">
              <Chip className="text-amber-400 border-amber-500/30 bg-amber-500/10">{label(o.kind)}</Chip>
              <p className="min-w-0 flex-1 text-[11px] font-mono text-muted-foreground">{o.subject}</p>
            </div>
            <p className="text-[11.5px]">{o.statement}</p>
          </HtcCard>
        ))}
      </section>

      <section className="space-y-2">
        <SectionHeader eyebrow="Rollback" title="Rollback readiness" />
        {run.rollbackReadiness.map((r) => (
          <p key={r.migrationItemId} className="text-[11.5px] text-muted-foreground">
            <span className="font-mono">{r.migrationItemId}</span> —{" "}
            {r.reversible ? "reversible" : "no exercisable rollback"}: {r.method}
          </p>
        ))}
      </section>
    </div>
  );
}
