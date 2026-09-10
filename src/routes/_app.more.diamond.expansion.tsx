// Diamond — RC-DIAMOND-002 runtime expansion readiness receipt.
// Read-only projection. Records distance to authorisation; grants nothing.
import { createFileRoute } from "@tanstack/react-router";
import { CheckCircle2, Ban, Lock, ShieldAlert } from "lucide-react";
import { HtcCard } from "@/components/htc";
import { PageHeader } from "@/components/PageHeader";
import { Badge } from "@/components/ui/badge";
import {
  buildDiamondExpansionReceipt,
  diamondExpansionReadiness,
} from "@/modules/diamond/lib/expansion-receipt";

export const Route = createFileRoute("/_app/more/diamond/expansion")({
  component: DiamondExpansionPage,
  head: () => ({
    meta: [
      { title: "Diamond Runtime Expansion · RC-DIAMOND-002 · Atlas" },
      {
        name: "description",
        content:
          "RC-DIAMOND-002: the derived readiness receipt for Diamond's deferred runtime expansion — inherited foundations, unsatisfied gates and what a human promotion would require.",
      },
      { property: "og:title", content: "Diamond Runtime Expansion · RC-DIAMOND-002" },
      {
        property: "og:description",
        content: "Runtime expansion stays deferred and guarded. Readiness is distance, never permission.",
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
  governance: "Governance",
};

function DiamondExpansionPage() {
  const receipt = buildDiamondExpansionReceipt();
  const readiness = diamondExpansionReadiness(receipt);

  return (
    <div className="pb-28">
      <PageHeader title="RC-DIAMOND-002" subtitle="Runtime expansion readiness" back="/more/diamond" />

      <div className="space-y-4 px-4 pt-4">
        <HtcCard variant="glass" className="p-4">
          <div className="flex items-center gap-1.5 text-amber-500">
            <ShieldAlert className="h-4 w-4" />
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em]">{receipt.receiptId}</p>
          </div>
          <h2 className="mt-1.5 text-lg font-semibold">
            {receipt.outcome === "readiness_recorded_expansion_withheld"
              ? "Readiness recorded · expansion withheld"
              : "Authorisation observed"}
          </h2>
          <p className="mt-1 text-[12px] leading-snug text-muted-foreground">{receipt.label}</p>

          <div className="mt-3 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl border border-border/60 bg-card/40 px-2 py-2">
              <p className="text-[12.5px] font-semibold">{receipt.seedStanding}</p>
              <p className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">Standing</p>
            </div>
            <div className="rounded-xl border border-border/60 bg-card/40 px-2 py-2">
              <p className="text-[12.5px] font-semibold">{receipt.runtimeCeiling}</p>
              <p className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">Ceiling</p>
            </div>
            <div className="rounded-xl border border-border/60 bg-card/40 px-2 py-2">
              <p className="text-[12.5px] font-semibold">{receipt.guarded ? "Guarded" : "Unguarded"}</p>
              <p className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">Hard stop</p>
            </div>
          </div>

          <div className="mt-3">
            <div className="flex items-center justify-between text-[11px] text-muted-foreground">
              <span>Gates satisfied</span>
              <span className="font-medium text-foreground">
                {readiness.satisfied}/{readiness.total} · {readiness.percent}%
              </span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-amber-500" style={{ width: `${readiness.percent}%` }} />
            </div>
            <p className="mt-1.5 text-[10.5px] leading-snug text-muted-foreground">
              {readiness.capabilitiesReady} of {readiness.capabilitiesTotal} capabilities have every gate satisfied.
              Full readiness would still require a human promotion receipt — readiness is distance, not permission.
            </p>
          </div>

          <p className="mt-3 rounded-lg border border-border/60 bg-card/40 p-2 text-[10.5px] leading-relaxed text-muted-foreground">
            Successor of <span className="font-mono">{receipt.predecessorSeedId}</span> (RC-DIAMOND-001). A migration
            touching <span className="font-mono">{receipt.seedId}</span> is withheld with{" "}
            <span className="font-mono">{receipt.guardCode}</span>.
          </p>
        </HtcCard>

        {receipt.capabilities.map((c) => (
          <HtcCard key={c.id} variant="glass" className="p-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                  {AREA_LABEL[c.area] ?? c.area}
                </p>
                <p className="mt-0.5 text-[12.5px] font-medium leading-snug">{c.statement}</p>
              </div>
              <Badge
                variant="outline"
                className={
                  c.state === "refused_categorically"
                    ? "shrink-0 border-destructive/30 bg-destructive/10 text-destructive"
                    : "shrink-0 border-amber-500/30 bg-amber-500/15 text-amber-500"
                }
              >
                {c.state === "refused_categorically" ? <Ban className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
                {c.state === "refused_categorically" ? "refused" : "deferred"}
              </Badge>
            </div>

            <p className="mt-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              Inherited from the bounded implementation
            </p>
            <ul className="mt-1 space-y-0.5">
              {c.inheritedFoundation.map((f) => (
                <li key={f} className="text-[11px] leading-snug text-muted-foreground">
                  · {f}
                </li>
              ))}
            </ul>

            <p className="mt-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Gates</p>
            <ul className="mt-1 space-y-1.5">
              {c.gates.map((g) => (
                <li key={g.id} className="rounded-lg border border-border/60 bg-card/40 p-2">
                  <div className="flex items-start gap-1.5">
                    {g.state === "satisfied" ? (
                      <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-primary" />
                    ) : (
                      <Lock className="mt-0.5 h-3 w-3 shrink-0 text-amber-500" />
                    )}
                    <p className="text-[11.5px] leading-snug">{g.requirement}</p>
                  </div>
                  <p className="mt-1 text-[10.5px] leading-snug text-muted-foreground">{g.evidence}</p>
                </li>
              ))}
            </ul>

            <p className="mt-2 text-[10.5px] leading-snug text-muted-foreground">
              <span className="font-semibold text-foreground">If built early: </span>
              {c.consequenceIfBuiltEarly}
            </p>
          </HtcCard>
        ))}

        <section className="space-y-2">
          <h3 className="px-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            What a promotion would require
          </h3>
          <HtcCard variant="glass" className="p-3">
            <ul className="space-y-1">
              {receipt.promotionRequirements.map((r) => (
                <li key={r} className="text-[11.5px] leading-snug text-muted-foreground">
                  · {r}
                </li>
              ))}
            </ul>
          </HtcCard>
        </section>

        <section className="space-y-2">
          <h3 className="px-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            Authorising decisions
          </h3>
          <HtcCard variant="glass" className="p-3">
            {receipt.authorisingReceipts.length === 0 ? (
              <p className="text-[11.5px] leading-snug text-muted-foreground">
                None. No human receipt authorises runtime expansion. This absence is recorded, not missing.
              </p>
            ) : (
              <ul className="space-y-1">
                {receipt.authorisingReceipts.map((r) => (
                  <li key={r.id} className="text-[11.5px] leading-snug text-muted-foreground">
                    <span className="font-mono">{r.id}</span> · {r.decidedAt} · {r.decisionActor}
                  </li>
                ))}
              </ul>
            )}
          </HtcCard>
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
