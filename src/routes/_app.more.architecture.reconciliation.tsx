// Architecture reconciliation — read-only inspection surface.
//
// Renders ObservedHolonCapabilityGraphSnapshot v0.1. Nothing on this page
// mutates state, grants authority, or schedules work.
import { createFileRoute } from "@tanstack/react-router";
import { AlertTriangle, HelpCircle } from "lucide-react";
import { HtcCard, SectionHeader } from "@/components/htc";
import { Chip, FieldValue, KV } from "@/components/software/primitives";
import {
  CAPABILITIES,
  HOLONS,
  LEDGER,
  MIGRATION,
  PROJECTIONS,
  RELATIONSHIPS,
  SERVICES,
  SUBJECTS,
  UNRESOLVED_QUESTIONS,
  RELATIONSHIP_INVARIANTS,
  rankedContradictions,
  snapshotSummary,
} from "@/modules/holonarchy";
import { RehearsalPanel } from "@/components/holonarchy/RehearsalPanel";
import { BoundedIdentityPanel } from "@/components/holonarchy/BoundedIdentityPanel";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/more/architecture/reconciliation")({
  head: () => ({
    meta: [
      { title: "Architecture Reconciliation — Atlas" },
      {
        name: "description",
        content:
          "Observed holon and capability graph with a reconciliation ledger, ranked contradiction queue and a non-executing migration DAG. Inspection only.",
      },
      { property: "og:title", content: "Architecture Reconciliation — Atlas" },
      {
        property: "og:description",
        content: "What the architecture is, what is claimed, and what is unresolved — kept apart.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ReconciliationPage,
});

const LAYER_TONE: Record<string, string> = {
  reality: "text-emerald-400 border-emerald-500/30 bg-emerald-500/10",
  policy: "text-primary border-primary/40 bg-primary/10",
  projection: "text-sky-400 border-sky-500/30 bg-sky-500/10",
  implementation: "text-muted-foreground",
  unresolved: "text-amber-400 border-amber-500/30 bg-amber-500/10",
};

const STANDING_TONE: Record<string, string> = {
  established: "text-emerald-400 border-emerald-500/30 bg-emerald-500/10",
  accepted: "text-emerald-400 border-emerald-500/30 bg-emerald-500/10",
  provisional: "text-sky-400 border-sky-500/30 bg-sky-500/10",
  candidate: "text-sky-300 border-sky-400/30 bg-sky-400/10",
  deferred: "text-muted-foreground",
  contradicted: "text-amber-400 border-amber-500/30 bg-amber-500/10",
  superseded: "text-fuchsia-400 border-fuchsia-500/30 bg-fuchsia-500/10",
  unknown: "text-amber-300 border-amber-400/40 bg-amber-400/10",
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

function ReconciliationPage() {
  const summary = snapshotSummary();
  const contradictions = rankedContradictions();

  return (
    <div className="space-y-6 pb-6">
      <SectionHeader eyebrow="Inspection only" title="Architecture reconciliation" />

      <HtcCard variant="glass" className="space-y-3 p-4">
        <p className="text-[12px] leading-snug text-muted-foreground">
          ObservedHolonCapabilityGraphSnapshot v0.1. This artefact records what the architecture
          currently is, what is claimed about it, and what remains unresolved — and keeps those
          three apart. It creates no storage, grants no authority, and schedules no work.
          "Canonical" names the ambition, not the standing of this version.
        </p>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          <Stat n={summary.subjects} caption="Subjects" />
          <Stat n={summary.holons} caption="Holons" />
          <Stat n={summary.capabilities} caption="Capabilities" />
          <Stat n={summary.services} caption="Services" />
          <Stat n={summary.relationships} caption="Relationships" />
          <Stat n={summary.claims} caption="Claims" />
          <Stat n={summary.contradictions} caption="Contradictions" />
          <Stat n={summary.migrationItems} caption="Migration items" />
          <Stat n={summary.unresolvedSubjects} caption="Unresolved subjects" />
          <Stat n={summary.unresolvedQuestions} caption="Open questions" />
        </div>
      </HtcCard>

      <HtcCard variant="glass" className="space-y-2 p-4">
        <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Relationship invariants</p>
        <ul className="grid gap-0.5 sm:grid-cols-2">
          {RELATIONSHIP_INVARIANTS.map((r) => (
            <li key={r} className="text-[11.5px] text-muted-foreground">— {r}</li>
          ))}
        </ul>
      </HtcCard>

      <section className="space-y-3">
        <SectionHeader eyebrow={`${contradictions.length} entries`} title="Contradiction queue" />
        <p className="text-[11.5px] text-muted-foreground">
          Ranked by constitutional and authority consequence. Rank is a reading of consequence, not
          a work order.
        </p>
        {contradictions.map((c) => (
          <HtcCard key={c.id} variant="glass" className="space-y-2 p-4">
            <div className="flex flex-wrap items-start gap-2">
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-semibold">{label(c.kind)}</p>
                <p className="text-[10px] font-mono text-muted-foreground">{c.id}</p>
              </div>
              <Chip className="text-amber-400 border-amber-500/30 bg-amber-500/10">
                constitutional {c.ranking.constitutional}
              </Chip>
              <Chip>authority {c.ranking.authority}</Chip>
              <Chip>{c.detectedBy}</Chip>
            </div>
            <p className="text-[12px] leading-snug">{c.statement}</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <KV label="Subjects">
                <div className="flex flex-wrap gap-1">
                  {c.subjects.map((s) => (
                    <Chip key={s}>{s}</Chip>
                  ))}
                </div>
              </KV>
              <KV label="Resolves when">
                <ul className="space-y-0.5">
                  {c.resolutionConditions.map((r) => (
                    <li key={r} className="text-[11.5px] text-muted-foreground">— {r}</li>
                  ))}
                </ul>
              </KV>
            </div>
            {c.evidence.length > 0 && (
              <ul className="space-y-0.5">
                {c.evidence.map((e) => (
                  <li key={e.id} className="text-[10.5px] font-mono text-muted-foreground">
                    {e.confidence}: {e.source}
                  </li>
                ))}
              </ul>
            )}
          </HtcCard>
        ))}
      </section>

      <section className="space-y-3">
        <SectionHeader eyebrow={`${LEDGER.length} claims`} title="Reconciliation ledger" />
        {LEDGER.map((c) => (
          <HtcCard key={c.id} variant="glass" className="space-y-2 p-4">
            <div className="flex flex-wrap items-start gap-2">
              <p className="min-w-0 flex-1 text-[13px] font-semibold">{c.id}</p>
              <Chip className={cn(STANDING_TONE[c.standing])}>{c.standing}</Chip>
              <Chip className={cn(LAYER_TONE[c.claimedLayer])}>{c.claimedLayer}</Chip>
              <Chip>{label(c.implementationAuthority)}</Chip>
            </div>
            <p className="text-[12px] leading-snug">{c.statement}</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <KV label="Evidence for">
                <ul className="space-y-0.5">
                  {c.evidenceFor.map((e) => (
                    <li key={e.id} className="text-[11px] text-muted-foreground">
                      <span className="font-mono">{e.source}</span> — {e.note}
                    </li>
                  ))}
                </ul>
              </KV>
              <KV label="Evidence against">
                <ul className="space-y-0.5">
                  {c.evidenceAgainst.length ? (
                    c.evidenceAgainst.map((e) => (
                      <li key={e.id} className="text-[11px] text-muted-foreground">
                        <span className="font-mono">{e.source}</span> — {e.note}
                      </li>
                    ))
                  ) : (
                    <li className="text-[11.5px] italic text-muted-foreground">None recorded.</li>
                  )}
                </ul>
              </KV>
            </div>
            <KV label="If this claim is wrong">
              <p className="text-[11.5px] text-amber-400/90">{c.consequenceIfWrong}</p>
            </KV>
            <KV label="Steward">
              <div className="text-[11.5px]">
                <FieldValue field={c.steward} />
              </div>
            </KV>
          </HtcCard>
        ))}
      </section>

      <section className="space-y-3">
        <SectionHeader eyebrow={`${HOLONS.length} promoted · ${SUBJECTS.length} inspected`} title="Holons and subjects" />
        <p className="text-[11.5px] text-muted-foreground">
          Everything enters as a subject. Holon standing is earned through evidence; repository
          prominence never establishes it.
        </p>
        {HOLONS.map((h) => (
          <HtcCard key={h.id} variant="glass" className="space-y-2 p-4">
            <div className="flex flex-wrap items-start gap-2">
              <div className="min-w-0 flex-1">
                <p className="text-[14px] font-semibold">{h.name}</p>
                <p className="text-[10px] font-mono text-muted-foreground">{h.id}</p>
              </div>
              <Chip className={cn(LAYER_TONE[h.architecturalStanding])}>{h.architecturalStanding}</Chip>
              <Chip className={cn(STANDING_TONE[h.epistemicStanding])}>{h.epistemicStanding}</Chip>
            </div>
            <p className="text-[12px] text-muted-foreground">{h.purpose}</p>
            <div className="grid gap-3 sm:grid-cols-3">
              <KV label="Inside boundary">
                <ul className="space-y-0.5">
                  {h.boundary.inside.map((b) => (
                    <li key={b} className="text-[11px] text-muted-foreground">— {b}</li>
                  ))}
                </ul>
              </KV>
              <KV label="Outside boundary">
                <ul className="space-y-0.5">
                  {h.boundary.outside.map((b) => (
                    <li key={b} className="text-[11px] text-muted-foreground">— {b}</li>
                  ))}
                </ul>
              </KV>
              <KV label="Canonical truth owner">
                <div className="text-[11.5px]">
                  <FieldValue field={h.truth.canonicalTruthOwner} />
                </div>
              </KV>
            </div>
            {h.boundary.unresolved.length > 0 && (
              <ul className="space-y-0.5">
                {h.boundary.unresolved.map((q) => (
                  <li key={q} className="flex items-start gap-1 text-[11.5px] text-amber-400/90">
                    <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
                    <span>{q}</span>
                  </li>
                ))}
              </ul>
            )}
          </HtcCard>
        ))}
        <HtcCard variant="glass" className="space-y-2 p-4">
          <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Subjects not promoted</p>
          <ul className="grid gap-0.5 sm:grid-cols-2">
            {SUBJECTS.filter((s) => !s.promotedToHolon).map((s) => (
              <li key={s.id} className="flex items-center gap-1.5 text-[11.5px] text-muted-foreground">
                <Chip className={cn(LAYER_TONE[s.layer])}>{s.layer}</Chip>
                <span className="text-foreground/80">{s.name}</span>
                <span className="text-[10px]">{label(s.currentClassification)}</span>
              </li>
            ))}
          </ul>
        </HtcCard>
      </section>

      <section className="space-y-3">
        <SectionHeader eyebrow={`${CAPABILITIES.length} capabilities · ${SERVICES.length} expressions`} title="Capability graph" />
        <p className="text-[11.5px] text-muted-foreground">
          A capability is distinct from the interface delivering it. Many expressions never mean
          many truths, and stewardship absence is typed rather than filled in by containment.
        </p>
        {CAPABILITIES.map((c) => (
          <HtcCard key={c.id} variant="glass" className="space-y-2 p-4">
            <div className="flex flex-wrap items-start gap-2">
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-semibold">{c.name}</p>
                <p className="text-[10px] font-mono text-muted-foreground">{c.id}</p>
              </div>
              <Chip
                className={cn(
                  c.authorityClass === "administrative" && "text-amber-400 border-amber-500/30 bg-amber-500/10",
                )}
              >
                {c.authorityClass}
              </Chip>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <KV label="Owner">
                <div className="text-[11.5px]">
                  <FieldValue field={c.ownerHolon} />
                </div>
              </KV>
              <KV label="Purpose envelope">
                <p className="text-[11.5px] text-muted-foreground">{c.purposeEnvelope}</p>
              </KV>
            </div>
            {c.consequenceBoundary.length > 0 && (
              <KV label="Consequence boundary">
                <ul className="space-y-0.5">
                  {c.consequenceBoundary.map((b) => (
                    <li key={b} className="text-[11.5px] text-muted-foreground">— {b}</li>
                  ))}
                </ul>
              </KV>
            )}
            <KV label="Service expressions">
              <ul className="space-y-0.5">
                {SERVICES.filter((s) => s.capabilityRef === c.id).map((s) => (
                  <li key={s.id} className="text-[11.5px] text-muted-foreground">
                    <span className="font-mono text-foreground/80">{s.id}</span> · {label(s.embodimentType)} ·{" "}
                    {s.releaseStanding} · truth: {s.truthOwner}
                  </li>
                ))}
                {SERVICES.every((s) => s.capabilityRef !== c.id) && (
                  <li className="text-[11.5px] italic text-muted-foreground">No expression declared.</li>
                )}
              </ul>
            </KV>
            {c.commercialStanding.length > 0 && (
              <KV label="Commercial standing (eligibility only)">
                <ul className="space-y-0.5">
                  {c.commercialStanding.map((cs, i) => (
                    <li key={i} className="text-[11.5px] text-muted-foreground">
                      {label(cs.embodimentType)} · {label(cs.model)} ·{" "}
                      <span className={cs.eligible ? "text-emerald-400" : "text-amber-400"}>
                        {cs.eligible ? "eligible" : `blocked: ${cs.blockers.join("; ")}`}
                      </span>
                    </li>
                  ))}
                </ul>
              </KV>
            )}
          </HtcCard>
        ))}
      </section>

      <section className="space-y-3">
        <SectionHeader eyebrow={`${RELATIONSHIPS.length} edges`} title="Projections" />
        {PROJECTIONS.map((p) => (
          <HtcCard key={p.id} variant="glass" className="space-y-2 p-4">
            <p className="text-[13px] font-semibold">{p.name}</p>
            <p className="text-[11.5px] text-muted-foreground">{p.lens}</p>
            <p className="flex items-start gap-1 text-[11.5px] text-amber-400/90">
              <HelpCircle className="mt-0.5 h-3 w-3 shrink-0" />
              <span>{p.caveat}</span>
            </p>
            <ul className="space-y-1">
              {p.roots.map((r) => (
                <li key={r.id}>
                  <p className="text-[11.5px] text-foreground/80">
                    {r.label} <span className="text-muted-foreground">· {r.detail}</span>
                  </p>
                  {r.children.length > 0 && (
                    <ul className="ml-3 space-y-0.5">
                      {r.children.map((ch) => (
                        <li key={ch.id} className="text-[11px] text-muted-foreground">
                          — {ch.label} <span className="opacity-70">{ch.detail}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          </HtcCard>
        ))}
      </section>

      <section className="space-y-3">
        <SectionHeader eyebrow={`${MIGRATION.length} proposals`} title="Migration DAG (non-executing)" />
        {MIGRATION.map((m) => (
          <HtcCard key={m.id} variant="glass" className="space-y-2 p-4">
            <div className="flex flex-wrap items-start gap-2">
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-semibold">{label(m.classification)}</p>
                <p className="text-[10px] font-mono text-muted-foreground">{m.id}</p>
              </div>
              <Chip>{label(m.implementationAuthority)}</Chip>
              <Chip className={cn(m.runtimeRisk !== "none" && "text-amber-400 border-amber-500/30 bg-amber-500/10")}>
                risk {m.runtimeRisk}
              </Chip>
            </div>
            <p className="text-[12px] leading-snug">{m.whatChanges}</p>
            <p className="text-[11.5px] text-muted-foreground">{m.why}</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <KV label="Backwards compatibility">
                <p className="text-[11.5px] text-muted-foreground">{m.backwardsCompatibility}</p>
              </KV>
              <KV label="Rollback">
                <p className="text-[11.5px] text-muted-foreground">{m.rollbackStrategy}</p>
              </KV>
            </div>
          </HtcCard>
        ))}
      </section>

      <section className="space-y-3">
        <SectionHeader eyebrow={`${UNRESOLVED_QUESTIONS.length} open`} title="Unresolved questions" />
        {UNRESOLVED_QUESTIONS.map((q) => (
          <HtcCard key={q.id} variant="glass" className="space-y-1 p-4">
            <p className="text-[12.5px] font-semibold">{q.question}</p>
            <p className="text-[11.5px] text-muted-foreground">{q.whyUnresolved}</p>
            <p className="text-[11.5px] text-sky-400">Resolves when: {q.resolvesWhen}</p>
          </HtcCard>
        ))}
      </section>

      <RehearsalPanel />

      <BoundedIdentityPanel />
    </div>
  );
}
