// Part Four-A — read-only projection of the RC-HUB-001 resolution attempt.
//
// Owns: nothing. Derives everything at render time from the existing ledger,
// Holon records, subjects and Hub cores. No storage, no events, no authority.
import { AlertTriangle, ShieldOff, Undo2 } from "lucide-react";
import { HtcCard, SectionHeader } from "@/components/htc";
import { Chip, FieldValue } from "@/components/software/primitives";
import { boundedIdentity } from "@/modules/holonarchy";
import { cn } from "@/lib/utils";

const {
  NOT_IMPLEMENTED_LABEL,
  HOLON_CORE_NAME,
  HOLON_CORE_VERSION,
  buildResolutionReceipt,
  buildSuccessorReceipt,
  governingState,
  originalClaim,
  representativeIdentities,
} = boundedIdentity;

export function BoundedIdentityPanel() {
  const receipt = buildResolutionReceipt();
  const successor = buildSuccessorReceipt();
  const appointment = successor.appointmentEvent;
  const ratified = successor.outcome === "resolved_for_implementation_review";
  const claim = originalClaim();
  const identities = representativeIdentities();
  const governing = governingState(receipt);


  return (
    <section className="space-y-4">
      <SectionHeader
        eyebrow={`${HOLON_CORE_NAME} ${HOLON_CORE_VERSION} · ${NOT_IMPLEMENTED_LABEL}`}
        title="Bounded identity — RC-HUB-001"
      />

      <div className="glass rounded-2xl p-4">
        <p className="text-[12px] leading-snug text-muted-foreground">
          A neutral bounded-identity contract stated without reference to Hub. Hub remains one
          identity kind among several, and <code>HubCore</code> is untouched — compatibility runs
          through an adapter. Everything below is derived at render time and discarded; nothing here
          is implemented in production.
        </p>
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <HtcCard className="space-y-2 p-4">
          <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
            Historical claim (preserved)
          </p>
          <div className="flex flex-wrap items-center gap-1.5">
            <code className="text-[11px] font-semibold">{claim.id}</code>
            <Chip>{claim.standing}</Chip>
            <Chip>{claim.claimedLayer}</Chip>
          </div>
          <p className="text-[12px] leading-snug text-foreground/90">{claim.statement}</p>
          <p className="text-[11px] text-muted-foreground">
            Steward: <FieldValue field={claim.steward} />
          </p>
        </HtcCard>

        <HtcCard className="space-y-2 p-4">
          <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
            Resolution receipt (append-only projection)
          </p>
          <div className="flex flex-wrap items-center gap-1.5">
            <code className="text-[11px] font-semibold">{receipt.receiptId}</code>
            <Chip
              className={cn(
                receipt.outcome === "unresolved"
                  ? "text-amber-400 border-amber-500/30 bg-amber-500/10"
                  : "text-muted-foreground",
              )}
            >
              {receipt.outcome.replace(/_/g, " ")}
            </Chip>
            <Chip className="text-amber-300/90 border-amber-500/30 bg-amber-500/10">
              <ShieldOff className="h-3 w-3" />
              {receipt.implementationAuthority.replace(/_/g, " ")}
            </Chip>
          </div>
          <p className="text-[11px] text-muted-foreground">
            Currently governing:{" "}
            <span className="text-foreground/85">
              {governing === "original_claim" ? "the original claim" : "the resolution receipt"}
            </span>
          </p>
          <p className="text-[11px] text-muted-foreground">
            Steward: <FieldValue field={receipt.steward} />
          </p>
          {receipt.withheldReasons.length > 0 && (
            <ul className="list-disc space-y-0.5 pl-4 text-[11px] leading-snug text-amber-300/90">
              {receipt.withheldReasons.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          )}
        </HtcCard>
      </div>

      <HtcCard className="space-y-3 p-4">
        <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
          Part Four-B — ratification (append-only successor)
        </p>

        <div className="rounded-lg border border-border/50 bg-card/30 p-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <code className="text-[11px] font-semibold">{appointment.eventId}</code>
            <Chip>{new Date(appointment.at).toISOString().slice(0, 10)}</Chip>
            <Chip>ceiling: {appointment.authorityCeiling.replace(/_/g, " ")}</Chip>
          </div>
          <p className="mt-1 text-[11px] leading-snug text-muted-foreground">{appointment.source}</p>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {appointment.appointments.map((a) => (
              <div key={a.role} className="rounded-lg border border-border/40 bg-background/30 p-2">
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                  {a.role.replace(/_/g, " ")}
                </p>
                <p className="text-[12px] font-semibold text-foreground/90">{a.name}</p>
                <p className="text-[10.5px] text-muted-foreground">
                  identity ref: <FieldValue field={a.identityRef} />
                </p>
                <p className="mt-1 text-[10.5px] leading-snug text-muted-foreground">{a.scope}</p>
              </div>
            ))}
          </div>
          <p className="mt-2 text-[10.5px] leading-snug text-muted-foreground">
            Not decision actors: {appointment.nonDecisionActors.join(" · ")}
          </p>
        </div>

        <div className="rounded-lg border border-border/50 bg-card/30 p-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <code className="text-[11px] font-semibold">{successor.receiptId}</code>
            <Chip
              className={cn(
                ratified
                  ? "text-emerald-400 border-emerald-500/30 bg-emerald-500/10"
                  : "text-amber-400 border-amber-500/30 bg-amber-500/10",
              )}
            >
              {successor.outcome.replace(/_/g, " ")}
            </Chip>
            <Chip className="text-amber-300/90 border-amber-500/30 bg-amber-500/10">
              <ShieldOff className="h-3 w-3" />
              {successor.implementationAuthority.replace(/_/g, " ")}
            </Chip>
          </div>
          <p className="mt-1 text-[11px] text-muted-foreground">
            Succeeds <code className="text-[10.5px]">{successor.predecessorReceiptId}</code> (
            {successor.predecessorOutcome.replace(/_/g, " ")}, preserved) · steward{" "}
            <FieldValue field={successor.steward} /> · human decision actor{" "}
            <FieldValue field={successor.decisionActor} />
          </p>
          <ul className="mt-2 space-y-0.5 text-[11px] leading-snug">
            {successor.outcomeConditions.map((c) => (
              <li key={c.condition} className={c.met ? "text-muted-foreground" : "text-destructive"}>
                {c.met ? "✓" : "✕"} {c.condition}
              </li>
            ))}
          </ul>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <Chip>
              <Undo2 className="h-3 w-3" />
              rollback {successor.rollback.outcome.replace(/_/g, " ")}
            </Chip>
            <Chip>before {successor.rollback.beforeDigest.slice(0, 16)}</Chip>
            <Chip>restored {successor.rollback.restoredDigest.slice(0, 16)}</Chip>
          </div>
          {successor.withheldReasons.length > 0 && (
            <ul className="mt-2 list-disc space-y-0.5 pl-4 text-[11px] leading-snug text-amber-300/90">
              {successor.withheldReasons.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          )}
          {ratified && (
            <p className="mt-2 text-[10.5px] uppercase tracking-wider text-emerald-300/90">
              {successor.label}
            </p>
          )}
        </div>

        <div>
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Chain</p>
          <ol className="list-decimal space-y-0.5 pl-4 text-[11px] leading-snug text-muted-foreground">
            {successor.chain.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </div>

        <div>
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
            Remaining typed absences & follow-ups
          </p>
          <ul className="list-disc space-y-0.5 pl-4 text-[11px] leading-snug text-muted-foreground">
            {successor.typedAbsences.map((a) => (
              <li key={`${a.subject}:${a.kind}`}>
                <span className="text-foreground/80">{a.subject}</span> — {a.kind}: {a.note}
              </li>
            ))}
          </ul>
        </div>
      </HtcCard>



      <HtcCard className="space-y-2 p-4">
        <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
          Representative identities ({identities.length})
        </p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-[11.5px]">
            <thead className="text-[9.5px] uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="py-1 pr-3">Identity</th>
                <th className="py-1 pr-3">Kind</th>
                <th className="py-1 pr-3">Hub ancestry</th>
                <th className="py-1 pr-3">Authority</th>
                <th className="py-1 pr-3">Typed absences</th>
              </tr>
            </thead>
            <tbody className="text-muted-foreground">
              {identities.map((i) => (
                <tr key={i.identityRef} className="border-t border-border/40">
                  <td className="py-1.5 pr-3 text-foreground/90">{i.identityRef}</td>
                  <td className="py-1.5 pr-3">{i.core.identityKind}</td>
                  <td className="py-1.5 pr-3">
                    {i.core.parentHubRef.kind === "known"
                      ? `parent: ${i.core.parentHubRef.value}`
                      : `not recorded (${i.core.parentHubRef.absence})`}
                    {i.core.hubAffiliationRef.kind === "known" ? ` · affiliation: ${i.core.hubAffiliationRef.value}` : ""}
                  </td>
                  <td className="py-1.5 pr-3">{i.core.authority.authorityClass}</td>
                  <td className="py-1.5 pr-3">{i.typedAbsences.join(" · ") || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </HtcCard>

      <div className="grid gap-3 lg:grid-cols-2">
        <HtcCard className="space-y-2 p-4">
          <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
            Compatibility checks
          </p>
          <ul className="space-y-1.5">
            {receipt.compatibility.map((c) => (
              <li key={c.id} className="rounded-lg border border-border/50 bg-card/30 p-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <code className="text-[10.5px]">{c.id}</code>
                  <Chip
                    className={cn(
                      c.passed
                        ? "text-emerald-400 border-emerald-500/30 bg-emerald-500/10"
                        : "text-destructive border-destructive/30 bg-destructive/10",
                    )}
                  >
                    {c.passed ? "passed" : "failed"}
                  </Chip>
                </div>
                <p className="mt-1 text-[11px] leading-snug text-muted-foreground">{c.detail}</p>
              </li>
            ))}
          </ul>
        </HtcCard>

        <div className="space-y-3">
          <HtcCard className="space-y-1.5 p-4">
            <p className="flex items-center gap-1.5 text-[12px] font-semibold text-foreground">
              <Undo2 className="h-3.5 w-3.5" />
              Rollback exercise
            </p>
            <p className="text-[11px] text-muted-foreground">{receipt.rollback.method}</p>
            <div className="flex flex-wrap gap-1.5">
              <Chip>{receipt.rollback.outcome.replace(/_/g, " ")}</Chip>
              <Chip>before {receipt.rollback.beforeDigest.slice(0, 16)}</Chip>
              <Chip>restored {receipt.rollback.restoredDigest.slice(0, 16)}</Chip>
            </div>
            <ul className="list-disc space-y-0.5 pl-4 text-[11px] leading-snug text-muted-foreground">
              {receipt.rollback.whatDidNotChange.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          </HtcCard>

          <HtcCard className="space-y-1.5 p-4">
            <p className="flex items-center gap-1.5 text-[12px] font-semibold text-amber-400">
              <AlertTriangle className="h-3.5 w-3.5" />
              Remaining contradictions & typed absences
            </p>
            <div className="flex flex-wrap gap-1">
              {receipt.contradictionsRemaining.map((c) => (
                <Chip key={c} className="text-amber-400 border-amber-500/30 bg-amber-500/10">
                  {c}
                </Chip>
              ))}
            </div>
            <ul className="list-disc space-y-0.5 pl-4 text-[11px] leading-snug text-muted-foreground">
              {receipt.typedAbsences.map((a) => (
                <li key={`${a.subject}:${a.kind}`}>
                  <span className="text-foreground/80">{a.subject}</span> — {a.kind}: {a.note}
                </li>
              ))}
            </ul>
          </HtcCard>
        </div>
      </div>

      <p className="text-[10.5px] uppercase tracking-wider text-amber-300/80">
        {NOT_IMPLEMENTED_LABEL}
      </p>
    </section>
  );
}
