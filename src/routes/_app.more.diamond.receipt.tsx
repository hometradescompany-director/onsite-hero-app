// Diamond — RC-DIAMOND-001 bounded implementation receipt.
// Read-only projection. Every row is derived from repository evidence.
import { createFileRoute } from "@tanstack/react-router";
import { CheckCircle2, CircleDashed, Gem, Lock } from "lucide-react";
import { HtcCard } from "@/components/htc";
import { PageHeader } from "@/components/PageHeader";
import { Badge } from "@/components/ui/badge";
import {
  buildDiamondImplementationReceipt,
  diamondReceiptProgress,
} from "@/modules/diamond/lib/implementation-receipt";

export const Route = createFileRoute("/_app/more/diamond/receipt")({
  component: DiamondReceiptPage,
  head: () => ({
    meta: [
      { title: "Diamond Receipt · RC-DIAMOND-001 · Atlas" },
      {
        name: "description",
        content:
          "RC-DIAMOND-001: the derived receipt for Diamond's bounded defensive implementation — capability coverage, categorical refusals, withheld runtime expansion and typed absences.",
      },
      { property: "og:title", content: "Diamond Receipt · RC-DIAMOND-001" },
      {
        property: "og:description",
        content: "Progress over the bounded scope only. Withheld capability is recorded, never counted as debt.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

const AREA_LABEL: Record<string, string> = {
  authorisation: "Authorisation",
  consequence_ceiling: "Consequence ceiling",
  observation: "Observation",
  epistemics: "Epistemics",
  provenance: "Provenance",
  governance: "Governance",
};

function DiamondReceiptPage() {
  const receipt = buildDiamondImplementationReceipt();
  const progress = diamondReceiptProgress(receipt);
  const areas = [...new Set(receipt.capabilities.map((c) => c.area))];

  return (
    <div className="pb-28">
      <PageHeader title="RC-DIAMOND-001" subtitle="Bounded implementation receipt" back="/more/diamond" />

      <div className="space-y-4 px-4 pt-4">
        <HtcCard variant="glass" className="p-4">
          <div className="flex items-center gap-1.5 text-primary">
            <Gem className="h-4 w-4" />
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em]">{receipt.receiptId}</p>
          </div>
          <h2 className="mt-1.5 text-lg font-semibold">
            {receipt.outcome === "bounded_implementation_established"
              ? "Bounded implementation established"
              : receipt.outcome === "bounded_implementation_partial"
                ? "Bounded implementation partial"
                : "Unresolved"}
          </h2>
          <p className="mt-1 text-[12px] leading-snug text-muted-foreground">{receipt.label}</p>

          <div className="mt-3">
            <div className="flex items-center justify-between text-[11px] text-muted-foreground">
              <span>Bounded coverage</span>
              <span className="font-medium text-foreground">
                {progress.implemented}/{progress.boundedTotal} · {progress.percent}%
              </span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-primary" style={{ width: `${progress.percent}%` }} />
            </div>
            <p className="mt-1.5 text-[10.5px] leading-snug text-muted-foreground">
              {progress.withheld} capabilities are deliberately withheld under{" "}
              <span className="font-mono">{receipt.deferredSuccessorId}</span> ({receipt.deferredSuccessorStanding}).
              Withheld is not debt.
            </p>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2 text-center">
            <div className="rounded-xl border border-border/60 bg-card/40 px-2 py-2">
              <p className="text-[12.5px] font-semibold">{receipt.consequenceCeiling}</p>
              <p className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">Ceiling</p>
            </div>
            <div className="rounded-xl border border-border/60 bg-card/40 px-2 py-2">
              <p className="text-[12.5px] font-semibold">{receipt.categoricalRefusals.length}</p>
              <p className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">Refused outright</p>
            </div>
          </div>
        </HtcCard>

        {areas.map((area) => (
          <section key={area} className="space-y-2">
            <h3 className="px-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              {AREA_LABEL[area] ?? area}
            </h3>
            {receipt.capabilities
              .filter((c) => c.area === area)
              .map((c) => (
                <HtcCard key={c.id} variant="glass" className="p-3">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-[12.5px] font-medium leading-snug">{c.statement}</p>
                    <Badge
                      variant="outline"
                      className={
                        c.state === "implemented"
                          ? "shrink-0 border-primary/30 bg-primary/15 text-primary"
                          : c.state === "withheld"
                            ? "shrink-0 border-amber-500/30 bg-amber-500/15 text-amber-500"
                            : "shrink-0"
                      }
                    >
                      {c.state === "implemented" ? (
                        <CheckCircle2 className="h-3 w-3" />
                      ) : c.state === "withheld" ? (
                        <Lock className="h-3 w-3" />
                      ) : (
                        <CircleDashed className="h-3 w-3" />
                      )}
                      {c.state}
                    </Badge>
                  </div>
                  <p className="mt-1 text-[11px] leading-snug text-muted-foreground">{c.detail}</p>
                  <ul className="mt-1.5 space-y-0.5">
                    {c.evidence.map((e) => (
                      <li key={e} className="truncate font-mono text-[10px] text-muted-foreground">
                        {e}
                      </li>
                    ))}
                  </ul>
                </HtcCard>
              ))}
          </section>
        ))}

        <section className="space-y-2">
          <h3 className="px-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            Human decisions this stands on
          </h3>
          {receipt.governingReceipts.map((r) => (
            <HtcCard key={r.id} variant="glass" className="p-3">
              <p className="font-mono text-[11.5px]">{r.id}</p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                {r.decidedAt} · {r.decisionActor} · {r.scope.replace(/_/g, " ")}
              </p>
            </HtcCard>
          ))}
        </section>

        <section className="space-y-2">
          <h3 className="px-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">Withheld</h3>
          <HtcCard variant="glass" className="p-3">
            <ul className="space-y-1">
              {receipt.withheld.map((w) => (
                <li key={w} className="text-[11.5px] leading-snug text-muted-foreground">
                  · {w}
                </li>
              ))}
            </ul>
          </HtcCard>
        </section>

        <section className="space-y-2">
          <h3 className="px-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            Typed absences
          </h3>
          {receipt.typedAbsences.map((a) => (
            <HtcCard key={a.subject} variant="glass" className="p-3">
              <div className="flex items-center gap-1.5">
                <Badge variant="outline" className="text-[10px]">{a.kind}</Badge>
                <p className="truncate text-[12px] font-medium">{a.subject}</p>
              </div>
              <p className="mt-1 text-[11px] leading-snug text-muted-foreground">{a.note}</p>
            </HtcCard>
          ))}
        </section>

        <section className="space-y-2">
          <h3 className="px-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            Still unresolved
          </h3>
          <HtcCard variant="glass" className="p-3">
            <ul className="space-y-1">
              {receipt.unresolvedQuestions.map((q) => (
                <li key={q} className="text-[11.5px] leading-snug text-muted-foreground">
                  · {q}
                </li>
              ))}
            </ul>
          </HtcCard>
        </section>
      </div>
    </div>
  );
}
