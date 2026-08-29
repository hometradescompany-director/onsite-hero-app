// Software Hub — library domain (v0).
// Every display title and credit string comes from the manifest-driven
// presentation layer. Never inline a programme title or credit here.
//
// Inspectable, read-only. Nothing here promotes, publishes or mutates standing.
// Evidence and promoted patterns are rendered as separate things on purpose.
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { AlertTriangle } from "lucide-react";
import { HtcCard, SectionHeader } from "@/components/htc";
import { Chip, FieldValue, KV } from "@/components/software/primitives";
import {
  EVIDENCE_PROJECTIONS,
  LIBRARY_IDENTITY,
  LIBRARY_OPEN_QUESTIONS,
  LIBRARY_PATTERNS,
  LIBRARY_PUBLICATION,
  SCAR_TISSUE,
  evidenceForPattern,
  libraryCounts,
  patternsForEvidence,
  validateLibrary,
  type LibraryMaturity,
} from "@/modules/software/library";
import {
  LIBRARY_NAME_SUCCESSION,
  LIBRARY_PRESENTATION,
  libraryPageTitle,
  lineageAliasNames,
  unsettledResearchVocabulary,
} from "@/modules/software/library-presentation";
import { cn } from "@/lib/utils";

const TITLE = libraryPageTitle();

export const Route = createFileRoute("/_app/more/software/library")({
  head: () => ({
    meta: [
      { title: TITLE },
      {
        name: "description",
        content:
          "Reusable architectural patterns with scar-tissue evidence, provenance, maturity, reversibility, verification receipts and implementation links inside the Atlas Software Hub.",
      },
      { property: "og:title", content: TITLE },
      {
        property: "og:description",
        content: "Evidence is not doctrine. A pattern earns standing through provenance, verification and a reversibility path.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: LibraryPage,
});

const SECTIONS = [
  "Overview",
  "Pattern registry",
  "Scar tissue evidence",
  "Equivalence",
  "Verification receipts",
  "Implementation links",
  "Publication",
  "Open questions",
] as const;
type Section = (typeof SECTIONS)[number];

const MATURITY_TONE: Record<LibraryMaturity, string> = {
  observed: "text-sky-400 border-sky-500/30 bg-sky-500/10",
  candidate: "text-amber-400 border-amber-500/30 bg-amber-500/10",
  validated: "text-emerald-400 border-emerald-500/30 bg-emerald-500/10",
  superseded: "text-muted-foreground border-border/60 bg-muted/40",
};

function LibraryPage() {
  const [section, setSection] = useState<Section>("Overview");
  const counts = libraryCounts();
  const violations = validateLibrary();

  return (
    <div className="space-y-5 pb-6">
      <SectionHeader eyebrow="Library" title={LIBRARY_PRESENTATION.displayTitle} />

      <HtcCard variant="glass" className="p-4 space-y-2">
        <p className="text-[12px] font-semibold">{LIBRARY_PRESENTATION.creditLine}</p>
        <p className="text-[12px] leading-snug text-muted-foreground">{LIBRARY_IDENTITY.proposition}</p>
        <p className="text-[11px] font-mono text-muted-foreground">
          JarrodCobbTypeScriptLibrary/{LIBRARY_IDENTITY.version} · {counts.patterns} patterns ·{" "}
          {counts.evidence} evidence entries ·{" "}
          {violations.length === 0 ? "0 invariant violations" : `${violations.length} violations`}
        </p>
        {violations.length > 0 && (
          <ul className="space-y-0.5">
            {violations.map((v, i) => (
              <li key={i} className="flex items-start gap-1 text-[11.5px] text-amber-400">
                <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
                <span>
                  {v.subject} · {v.rule} — {v.detail}
                </span>
              </li>
            ))}
          </ul>
        )}
      </HtcCard>

      <div className="flex gap-1.5 overflow-x-auto no-scrollbar -mx-4 px-4 pb-1">
        {SECTIONS.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setSection(s)}
            className={cn(
              "shrink-0 rounded-lg border px-2.5 py-1.5 text-[10.5px] font-semibold transition",
              section === s
                ? "border-primary/40 bg-primary/10 text-primary"
                : "border-border/60 text-muted-foreground hover:text-foreground",
            )}
          >
            {s}
          </button>
        ))}
      </div>

      {section === "Overview" && (
        <div className="space-y-3">
          <HtcCard variant="quiet" className="p-3.5 space-y-2.5">
            <KV label="Canonical display title">
              <p className="text-[12.5px]">{LIBRARY_PRESENTATION.displayTitle}</p>
              <p className="text-[11px] text-muted-foreground">
                {LIBRARY_PRESENTATION.creditLine} · sourced from {LIBRARY_PRESENTATION.source.manifestPath}
              </p>
            </KV>
            <KV label="Truth owner">
              <p className="text-[12px] text-muted-foreground leading-snug">{LIBRARY_IDENTITY.truthOwner}</p>
            </KV>
            <KV label="Lineage alias (predecessor programme name, preserved)">
              <div className="flex flex-wrap gap-1">
                {lineageAliasNames().map((a) => (
                  <Chip key={a.term} title={`${a.standing} — ${a.note}`}>
                    {a.term}
                  </Chip>
                ))}
              </div>
              <p className="text-[11px] text-muted-foreground leading-snug">
                {LIBRARY_NAME_SUCCESSION.relation} · programme identity preserved, historical identity not erased.
              </p>
            </KV>
            <KV label="Unsettled research vocabulary (not lineage, not a title)">
              <div className="flex flex-wrap gap-1">
                {unsettledResearchVocabulary().map((a) => (
                  <Chip key={a.term} title={`${a.standing} — ${a.note}`}>
                    {a.term}
                  </Chip>
                ))}
              </div>
            </KV>
            <KV label="Standing distribution">
              <div className="flex flex-wrap gap-1">
                {(Object.entries(counts.byMaturity) as [LibraryMaturity, number][]).map(([m, n]) => (
                  <Chip key={m} className={MATURITY_TONE[m]}>
                    {m} {n}
                  </Chip>
                ))}
              </div>
            </KV>
          </HtcCard>

          {EVIDENCE_PROJECTIONS.map((p) => (
            <HtcCard key={p.id} variant="quiet" className="p-3.5">
              <div className="flex items-start gap-2">
                <p className="min-w-0 flex-1 break-all text-[11.5px] font-mono">{p.title}</p>
                <Chip className={p.presentInRepo ? "" : "border-amber-500/30 bg-amber-500/10 text-amber-400"}>
                  {p.presentInRepo ? "present" : "not in repo"}
                </Chip>
              </div>
              <p className="mt-1.5 text-[11.5px] leading-snug text-muted-foreground">{p.note}</p>
              <p className="mt-1 text-[10.5px] uppercase tracking-wider text-muted-foreground/70">
                role: {p.role.replace(/_/g, " ")}
              </p>
            </HtcCard>
          ))}
        </div>
      )}

      {section === "Pattern registry" && (
        <div className="space-y-2.5">
          {LIBRARY_PATTERNS.map((p) => (
            <HtcCard key={p.id} variant="quiet" className="p-3.5 space-y-2">
              <div className="flex flex-wrap items-start gap-2">
                <p className="min-w-0 flex-1 text-[13px] font-semibold leading-snug">{p.name}</p>
                <Chip className={MATURITY_TONE[p.maturity]}>{p.maturity}</Chip>
                <Chip>{p.category}</Chip>
                <Chip>v{p.version}</Chip>
              </div>
              <p className="text-[12px] leading-snug text-muted-foreground">{p.requirement}</p>
              <div className="grid gap-2 sm:grid-cols-2">
                <KV label="Reversibility">
                  <FieldValue field={p.reversibility} />
                </KV>
                <KV label="Promoted by">
                  <p className="text-[11.5px] text-muted-foreground">{p.authority.promotedBy}</p>
                  <p className="text-[10.5px] text-muted-foreground/70">
                    implementation links grant authority: false
                  </p>
                </KV>
              </div>
              <KV label="Evidence it was promoted from">
                <ul className="space-y-0.5">
                  {evidenceForPattern(p.id).map((e) => (
                    <li key={e.id} className="text-[11px] text-muted-foreground">
                      <span className="font-mono text-[10px]">{e.id}</span> — {e.title}
                    </li>
                  ))}
                </ul>
              </KV>
              {p.uncertainty.length > 0 && (
                <KV label="Typed uncertainty">
                  <ul className="space-y-0.5">
                    {p.uncertainty.map((x) => (
                      <li key={x} className="text-[11px] italic text-amber-400/90">
                        {x}
                      </li>
                    ))}
                  </ul>
                </KV>
              )}
              <p className="text-[10px] font-mono text-muted-foreground/70">{p.id}</p>
            </HtcCard>
          ))}
        </div>
      )}

      {section === "Scar tissue evidence" && (
        <div className="space-y-2.5">
          <p className="text-[11.5px] leading-snug text-muted-foreground">
            Source observations. Nothing here holds doctrinal standing; a pattern is promoted from
            evidence by steward authority, never by the evidence existing.
          </p>
          {SCAR_TISSUE.map((e) => {
            const promoted = patternsForEvidence(e.id);
            return (
              <HtcCard key={e.id} variant="quiet" className="p-3.5 space-y-1.5">
                <div className="flex items-start gap-2">
                  <p className="min-w-0 flex-1 text-[12.5px] font-medium leading-snug">{e.title}</p>
                  <Chip>{e.standing.replace(/_/g, " ")}</Chip>
                </div>
                <p className="text-[11.5px] leading-snug text-muted-foreground">{e.observation}</p>
                <p className="text-[10.5px] font-mono text-muted-foreground/70">
                  {e.provenance.map((pr) => `${pr.confidence}:${pr.source}`).join(" · ")}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {promoted.length === 0
                    ? "Not promoted to any pattern."
                    : `Promoted into: ${promoted.map((p) => p.name).join(", ")}`}
                </p>
              </HtcCard>
            );
          })}
        </div>
      )}

      {section === "Equivalence" && (
        <div className="space-y-2.5">
          {LIBRARY_PATTERNS.map((p) => (
            <HtcCard key={p.id} variant="quiet" className="p-3.5">
              <p className="text-[12px] font-medium">{p.name}</p>
              <div className="mt-1">
                <FieldValue field={p.equivalence} />
              </div>
            </HtcCard>
          ))}
        </div>
      )}

      {section === "Verification receipts" && (
        <div className="space-y-2.5">
          {LIBRARY_PATTERNS.map((p) => (
            <HtcCard key={p.id} variant="quiet" className="p-3.5">
              <div className="flex items-start gap-2">
                <p className="min-w-0 flex-1 text-[12px] font-medium">{p.name}</p>
                <Chip className={MATURITY_TONE[p.maturity]}>{p.maturity}</Chip>
              </div>
              {p.verificationReceipts.length === 0 ? (
                <p className="mt-1 text-[11.5px] italic text-amber-400/90">
                  No verification receipt — standing cannot rise above candidate.
                </p>
              ) : (
                <ul className="mt-1 space-y-0.5">
                  {p.verificationReceipts.map((r) => (
                    <li key={r} className="text-[10.5px] font-mono text-muted-foreground">
                      {r}
                    </li>
                  ))}
                </ul>
              )}
            </HtcCard>
          ))}
        </div>
      )}

      {section === "Implementation links" && (
        <div className="space-y-2.5">
          <p className="text-[11.5px] leading-snug text-muted-foreground">
            Implementation → pattern → evidence. A link is a reference, never an authority grant.
          </p>
          {LIBRARY_PATTERNS.map((p) => (
            <HtcCard key={p.id} variant="quiet" className="p-3.5">
              <p className="text-[12px] font-medium">{p.name}</p>
              {p.implementationLinks.length === 0 ? (
                <p className="mt-1 text-[11.5px] italic text-muted-foreground">
                  No implementation links declared.
                </p>
              ) : (
                <ul className="mt-1 space-y-0.5">
                  {p.implementationLinks.map((l) => (
                    <li key={`${l.kind}:${l.ref}`} className="flex items-center gap-1.5">
                      <Chip>{l.kind}</Chip>
                      <span className="truncate text-[10.5px] font-mono text-muted-foreground">{l.ref}</span>
                    </li>
                  ))}
                </ul>
              )}
              <p className="mt-1 text-[10.5px] text-muted-foreground/70">
                Source evidence: {evidenceForPattern(p.id).map((e) => e.id).join(", ") || "none"}
              </p>
            </HtcCard>
          ))}
        </div>
      )}

      {section === "Publication" && (
        <HtcCard variant="quiet" className="p-3.5 space-y-2.5">
          <KV label="Publication intent">
            <Chip className="text-sky-400 border-sky-500/30 bg-sky-500/10">{LIBRARY_PUBLICATION.intent}</Chip>
          </KV>
          <KV label="Current availability">
            <Chip className="text-amber-400 border-amber-500/30 bg-amber-500/10">
              {LIBRARY_PUBLICATION.availability.replace(/_/g, " ")}
            </Chip>
          </KV>
          <KV label="Public package or repository">
            <FieldValue field={LIBRARY_PUBLICATION.publicArtifact} />
          </KV>
          <p className="text-[11.5px] leading-snug text-muted-foreground">
            Public intent does not imply unauthenticated exposure. This lens sits behind the
            authenticated Atlas shell, nothing has been published or deployed, and no public package
            or repository has been created.
          </p>
        </HtcCard>
      )}

      {section === "Open questions" && (
        <div className="space-y-2.5">
          {LIBRARY_OPEN_QUESTIONS.map((q) => (
            <HtcCard key={q.id} variant="quiet" className="p-3.5">
              <div className="flex items-start gap-2">
                <p className="min-w-0 flex-1 text-[12.5px] font-medium leading-snug">{q.question}</p>
                <Chip
                  className={
                    q.status === "deferred"
                      ? "border-border/60 bg-muted/40"
                      : "border-amber-500/30 bg-amber-500/10 text-amber-400"
                  }
                >
                  {q.status}
                </Chip>
              </div>
              <p className="mt-1 text-[11.5px] leading-snug text-muted-foreground">{q.note}</p>
            </HtcCard>
          ))}
        </div>
      )}
    </div>
  );
}
