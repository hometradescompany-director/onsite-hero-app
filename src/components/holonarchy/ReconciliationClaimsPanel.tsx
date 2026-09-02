// Holon-facing reconciliation lens — read-only.
//
// Owns: nothing. Reads the existing reconciliation ledger, contradiction queue
//       and unresolved questions from `@/modules/holonarchy`. No storage, no
//       events, no authority, no duplicated truth.
import { AlertTriangle, HelpCircle, ShieldOff } from "lucide-react";
import { HtcCard } from "@/components/htc";
import { Chip, FieldValue } from "@/components/software/primitives";
import { LEDGER, UNRESOLVED_QUESTIONS, rankedContradictions } from "@/modules/holonarchy";
import type { EvidenceRef, ReconciliationClaim } from "@/modules/holonarchy";
import { cn } from "@/lib/utils";

const STANDING_TONE: Record<string, string> = {
  accepted: "text-emerald-400 border-emerald-500/30 bg-emerald-500/10",
  provisional: "text-sky-400 border-sky-500/30 bg-sky-500/10",
  candidate: "text-sky-300 border-sky-400/30 bg-sky-400/10",
  deferred: "text-muted-foreground",
  contradicted: "text-amber-400 border-amber-500/30 bg-amber-500/10",
  rejected: "text-destructive border-destructive/30 bg-destructive/10",
  superseded: "text-muted-foreground",
  unresolved: "text-amber-400 border-amber-500/30 bg-amber-500/10",
};

function EvidenceList({ label, refs }: { label: string; refs: EvidenceRef[] }) {
  return (
    <div className="space-y-1">
      <p className="text-[9.5px] uppercase tracking-wider text-muted-foreground">{label}</p>
      {refs.length === 0 ? (
        <p className="text-[11px] italic text-muted-foreground">
          None recorded — stated, not implied.
        </p>
      ) : (
        <ul className="space-y-1">
          {refs.map((e) => (
            <li key={e.id} className="rounded-lg border border-border/50 bg-card/30 p-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <code className="text-[10.5px] text-foreground/90">{e.source}</code>
                <Chip>{e.confidence}</Chip>
              </div>
              <p className="mt-1 text-[11px] leading-snug text-muted-foreground">{e.note}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ClaimCard({ claim }: { claim: ReconciliationClaim }) {
  return (
    <HtcCard className="space-y-3 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <code className="text-[11px] font-semibold text-foreground">{claim.id}</code>
        <Chip className={cn(STANDING_TONE[claim.standing])}>{claim.standing}</Chip>
        <Chip>{claim.claimedLayer}</Chip>
        <Chip className="text-amber-300/90 border-amber-500/30 bg-amber-500/10">
          <ShieldOff className="h-3 w-3" />
          {claim.implementationAuthority.replace(/_/g, " ")}
        </Chip>
      </div>

      <p className="text-[12.5px] leading-snug text-foreground/90">{claim.statement}</p>

      <div className="grid gap-3 sm:grid-cols-2">
        <EvidenceList label="Evidence for" refs={claim.evidenceFor} />
        <EvidenceList label="Evidence against" refs={claim.evidenceAgainst} />
      </div>

      <div className="grid gap-3 text-[11px] sm:grid-cols-2">
        <div>
          <p className="text-[9.5px] uppercase tracking-wider text-muted-foreground">Steward</p>
          <FieldValue field={claim.steward} />
        </div>
        <div>
          <p className="text-[9.5px] uppercase tracking-wider text-muted-foreground">Subjects</p>
          <div className="mt-1 flex flex-wrap gap-1">
            {claim.subjects.map((s) => (
              <Chip key={s}>{s}</Chip>
            ))}
          </div>
        </div>
      </div>

      {claim.contradictions.length > 0 && (
        <div>
          <p className="text-[9.5px] uppercase tracking-wider text-muted-foreground">
            Open contradictions
          </p>
          <div className="mt-1 flex flex-wrap gap-1">
            {claim.contradictions.map((c) => (
              <Chip key={c} className="text-amber-400 border-amber-500/30 bg-amber-500/10">
                {c}
              </Chip>
            ))}
          </div>
        </div>
      )}

      <div className="rounded-lg border border-destructive/25 bg-destructive/5 p-2">
        <p className="text-[9.5px] uppercase tracking-wider text-destructive/90">
          Must not be superseded by
        </p>
        {claim.mustNotBeSupersededBy.length === 0 ? (
          <p className="text-[11px] italic text-muted-foreground">No protection recorded.</p>
        ) : (
          <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[11px] leading-snug text-muted-foreground">
            {claim.mustNotBeSupersededBy.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        )}
      </div>

      <div className="space-y-1 text-[11px] leading-snug text-muted-foreground">
        <p>
          <span className="text-foreground/80">If wrong: </span>
          {claim.consequenceIfWrong}
        </p>
        <p>
          <span className="text-foreground/80">Resolves when: </span>
          {claim.resolutionConditions.join(" · ") || "No condition recorded."}
        </p>
        {claim.notes && <p className="italic">{claim.notes}</p>}
      </div>
    </HtcCard>
  );
}

export function ReconciliationClaimsPanel() {
  const contradictions = rankedContradictions();

  return (
    <div className="space-y-4">
      <div className="glass rounded-2xl p-4">
        <p className="text-[12px] leading-snug text-muted-foreground">
          Read-only projection of the reconciliation ledger. Claims are not decisions: every entry
          keeps its standing, its evidence on both sides, what happens if it is wrong, and the
          supersession it must never receive. Implementation authority is{" "}
          <span className="text-foreground/80">inspection only</span> throughout — nothing on this
          screen grants a Holon template advisory, agentic or mutation capability.
        </p>
      </div>

      <div className="space-y-3">
        {LEDGER.map((claim) => (
          <ClaimCard key={claim.id} claim={claim} />
        ))}
      </div>

      <HtcCard className="space-y-2 p-4">
        <p className="flex items-center gap-1.5 text-[12px] font-semibold text-amber-400">
          <AlertTriangle className="h-3.5 w-3.5" />
          Contradiction queue ({contradictions.length})
        </p>
        <ul className="space-y-1.5">
          {contradictions.map((c) => (
            <li key={c.id} className="rounded-lg border border-border/50 bg-card/30 p-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <code className="text-[10.5px]">{c.id}</code>
                <Chip>{c.kind}</Chip>
              </div>
              <p className="mt-1 text-[11px] leading-snug text-muted-foreground">{c.statement}</p>
            </li>
          ))}
        </ul>
      </HtcCard>

      <HtcCard className="space-y-2 p-4">
        <p className="flex items-center gap-1.5 text-[12px] font-semibold text-foreground">
          <HelpCircle className="h-3.5 w-3.5 text-amber-400" />
          Typed absences ({UNRESOLVED_QUESTIONS.length})
        </p>
        <p className="text-[11px] text-muted-foreground">
          Questions the artefact refuses to answer without evidence. Absence is typed, never erased.
        </p>
        <ul className="space-y-1.5">
          {UNRESOLVED_QUESTIONS.map((q) => (
            <li key={q.id} className="rounded-lg border border-border/50 bg-card/30 p-2">
              <p className="text-[11.5px] leading-snug text-foreground/90">{q.question}</p>
              <p className="mt-1 text-[11px] leading-snug text-muted-foreground">
                {q.whyUnresolved}
              </p>
              <p className="mt-1 text-[10.5px] italic text-muted-foreground">
                Resolves when: {q.resolvesWhen}
              </p>
            </li>
          ))}
        </ul>
      </HtcCard>
    </div>
  );
}
