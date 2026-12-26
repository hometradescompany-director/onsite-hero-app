// Atlas — industry console surface. Answers the three Mission Control
// questions from declarative manifest data. No runtime data yet: these
// registries are declared, not born.
import { pageHead } from "@/lib/site";
import { createFileRoute } from "@tanstack/react-router";
import { Activity, AlertTriangle, ArrowRight, Radio, ShieldAlert } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { HtcCard, SectionHeader, LivePulse } from "@/components/htc";
import { getHub } from "@/atlas";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/more/hubs/$hubId/$consoleId")({
  head: () => pageHead("Hub console", "A single console within a hub, with its declared capabilities and state."),
  component: HubConsolePage,
});

const STATUS_TONE: Record<string, string> = {
  live: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  partial: "bg-amber-500/15 text-amber-400 border-amber-500/30",
  contract: "bg-sky-500/15 text-sky-400 border-sky-500/30",
  planned: "bg-muted text-muted-foreground border-border",
};

function HubConsolePage() {
  const { hubId, consoleId } = Route.useParams();
  const hub = getHub(hubId);
  const console_ = hub?.consoles.find((c) => c.id === consoleId);

  if (!hub || !console_) {
    return (
      <div>
        <PageHeader title="Unknown console" back="/more/hubs" />
        <p className="px-4 pt-6 text-sm text-muted-foreground">
          No console “{consoleId}” is declared for this hub.
        </p>
      </div>
    );
  }

  const registries = console_.registryKinds
    .map((k) => hub.registries.find((r) => r.kind === k))
    .filter((r): r is NonNullable<typeof r> => Boolean(r));

  const answers = [
    { icon: Activity, label: "What is happening", text: console_.answers.happening, tone: "text-primary bg-primary/10" },
    { icon: AlertTriangle, label: "What needs attention", text: console_.answers.attention, tone: "text-warning bg-warning/10" },
    { icon: ArrowRight, label: "What should happen next", text: console_.answers.next, tone: "text-info bg-info/10" },
  ];

  return (
    <div className="pb-8">
      <PageHeader
        title={console_.name}
        subtitle={`${hub.shortName} · ${console_.domainId}`}
        back={`/more/hubs/${hub.id}`}
      />

      <div className="px-4 pt-4 space-y-6">
        <HtcCard variant="glass" className="p-4">
          <div className="flex items-center gap-2 mb-1">
            <p className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Purpose</p>
            <LivePulse label="Declared" tone="info" />
          </div>
          <p className="text-[13px] leading-snug">{console_.purpose}</p>
        </HtcCard>

        <section>
          <SectionHeader eyebrow="Five seconds" title="Mission Control answers" />
          <div className="space-y-2">
            {answers.map((a) => (
              <HtcCard key={a.label} variant="glass" className="p-3.5 flex items-start gap-3">
                <span className={cn("grid place-items-center h-9 w-9 rounded-xl shrink-0", a.tone)}>
                  <a.icon className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-[9.5px] uppercase tracking-[0.16em] text-muted-foreground">
                    {a.label}
                  </p>
                  <p className="text-[12.5px] leading-snug mt-0.5">{a.text}</p>
                </div>
              </HtcCard>
            ))}
          </div>
        </section>

        <section>
          <SectionHeader eyebrow="Subscriptions" title="Event patterns" />
          <HtcCard variant="quiet" className="p-4">
            <div className="flex flex-wrap gap-1.5">
              {console_.subscribedEventPatterns.map((p) => (
                <span key={p} className="num text-[10.5px] font-mono px-2 py-1 rounded-lg bg-muted/50 border border-border/60 text-muted-foreground inline-flex items-center gap-1">
                  <Radio className="h-3 w-3 text-primary" />
                  {p}
                </span>
              ))}
            </div>
          </HtcCard>
        </section>

        <section>
          <SectionHeader eyebrow="Mounted" title="Registries surfaced" />
          <div className="space-y-2">
            {registries.map((r) => (
              <HtcCard key={r.kind} variant="quiet" className="p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold leading-tight">{r.name}</p>
                    <p className="num text-[10px] font-mono text-muted-foreground">{r.eventPrefix}*</p>
                  </div>
                  <span className={cn("shrink-0 text-[9px] uppercase tracking-wider px-1.5 py-0.5 rounded border", STATUS_TONE[r.status])}>
                    {r.status}
                  </span>
                </div>
                <p className="text-[11.5px] text-muted-foreground mt-1.5 leading-snug">{r.description}</p>
              </HtcCard>
            ))}
          </div>
        </section>

        <HtcCard variant="quiet" className="p-4 border-warning/25 bg-warning/5">
          <p className="text-[10px] uppercase tracking-[0.16em] text-warning/90 flex items-center gap-1">
            <ShieldAlert className="h-3 w-3" /> Incubation notice
          </p>
          <p className="text-[11.5px] text-muted-foreground mt-1.5 leading-snug">
            This console is declared, not born. No tables, permissions or events exist for its
            registries. Runtime surface is granted one registry at a time through the standard
            birth pattern, only after the comparison report shows the contract is stable.
          </p>
        </HtcCard>
      </div>
    </div>
  );
}
