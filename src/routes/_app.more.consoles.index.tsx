// Domain Consoles — the human projection of the Operating System's Domains.
//
// The manifest is data; this is its window. Domains are ordered by declared
// spine order, but each Domain's live signal count is drawn from the event
// spine so the OS shows where reality is currently moving.
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Activity, Brain, Hammer, MessageSquare, Shield, Sparkles, ChevronRight, Layers,
} from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { HtcCard, MetricCard, SectionHeader, LivePulse } from "@/components/htc";
import { CONSOLE_MANIFEST, consolesForDomain, matchesPattern, type DomainId } from "@/modules/consoles";
import { listRecentSystemEvents } from "@/modules/steward/lib/list.functions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/more/consoles/")({
  component: ConsolesIndex,
  head: () => ({
    meta: [
      { title: "Domain Consoles · HTC Hub" },
      { name: "description", content: "The five governing Domains of the HTC Hub operating system, each projected as a living console ordered by real activity." },
      { property: "og:title", content: "Domain Consoles · HTC Hub" },
      { property: "og:description", content: "Operations, Intelligence, Communications, Steward and Strategy — the OS watching itself." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

export const DOMAIN_ICON: Record<DomainId, typeof Hammer> = {
  operations: Hammer,
  intelligence: Brain,
  communications: MessageSquare,
  steward: Shield,
  strategy: Sparkles,
};

export const DOMAIN_ACCENT: Record<DomainId, string> = {
  operations: "text-primary bg-primary/10 border-primary/25",
  intelligence: "text-info bg-info/10 border-info/25",
  communications: "text-emerald-400 bg-emerald-500/10 border-emerald-500/25",
  steward: "text-amber-400 bg-amber-500/10 border-amber-500/25",
  strategy: "text-fuchsia-400 bg-fuchsia-500/10 border-fuchsia-500/25",
};

function ConsolesIndex() {
  const listEvents = useServerFn(listRecentSystemEvents);
  const { data } = useQuery({
    queryKey: ["console-domain-signal"],
    queryFn: () => listEvents({ data: { limit: 200 } }),
    staleTime: 30_000,
  });
  const events = data?.events ?? [];

  const domains = useMemo(
    () =>
      CONSOLE_MANIFEST.domains.map((d) => ({
        domain: d,
        consoles: consolesForDomain(d.id),
        signal: events.filter((e) =>
          d.subscribedEventPatterns.some((p) => matchesPattern(e.name, p)),
        ).length,
      })),
    [events],
  );

  const totalSignal = domains.reduce((n, d) => n + d.signal, 0);
  const consoleCount = CONSOLE_MANIFEST.consoles.length;

  return (
    <div className="pb-8">
      <PageHeader
        title="Domain Consoles"
        subtitle="Kernel → Registry → Entity → Module → Console → Domain → OS"
        back="/more"
      />

      <div className="px-4 pt-4 space-y-6 animate-rise">
        <div className="grid grid-cols-2 gap-3">
          <MetricCard label="Domains" value={CONSOLE_MANIFEST.domains.length} icon={Layers} hint="Governance boundaries" />
          <MetricCard
            label="Live signal"
            value={totalSignal}
            icon={Activity}
            tone="info"
            hint={`across ${consoleCount} consoles`}
            live={totalSignal > 0}
          />
        </div>

        <section>
          <SectionHeader
            eyebrow="Spine"
            title="Governing domains"
            live={totalSignal > 0}
          />
          <div className="space-y-2.5">
            {domains.map(({ domain, consoles, signal }) => {
              const Icon = DOMAIN_ICON[domain.id];
              const target = consoles.find((c) => c.id === domain.defaultConsoleId) ?? consoles[0];
              return (
                <Link
                  key={domain.id}
                  to="/more/consoles/$consoleId"
                  params={{ consoleId: target?.id ?? domain.defaultConsoleId }}
                  className="block"
                >
                  <HtcCard variant="glass" interactive className="p-4 relative overflow-hidden">
                    <div className={cn("absolute -right-14 -top-14 h-40 w-40 rounded-full blur-3xl opacity-20", DOMAIN_ACCENT[domain.id])} />
                    <div className="relative flex items-start gap-3">
                      <span className={cn("grid place-items-center h-11 w-11 rounded-xl border shrink-0", DOMAIN_ACCENT[domain.id])}>
                        <Icon className="h-5 w-5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <p className="font-semibold text-[15px] truncate">{domain.name}</p>
                          {signal > 0 && <LivePulse />}
                        </div>
                        <p className="text-[12px] text-muted-foreground">{domain.tagline}</p>
                        <div className="flex flex-wrap gap-1 mt-2">
                          {domain.ownedRegistries.slice(0, 4).map((r) => (
                            <span key={r} className="text-[10px] px-1.5 py-0.5 rounded-md bg-muted/50 text-muted-foreground font-mono">
                              {r}
                            </span>
                          ))}
                          {domain.ownedRegistries.length > 4 && (
                            <span className="text-[10px] px-1.5 py-0.5 text-muted-foreground">
                              +{domain.ownedRegistries.length - 4}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-muted-foreground mt-2">
                          {consoles.length} console{consoles.length === 1 ? "" : "s"} · {signal} recent signal{signal === 1 ? "" : "s"}
                        </p>
                      </div>
                      <ChevronRight className="h-4 w-4 text-muted-foreground/50 self-center shrink-0" />
                    </div>
                  </HtcCard>
                </Link>
              );
            })}
          </div>
        </section>

        <HtcCard variant="quiet" className="p-4">
          <p className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground mb-1">Doctrine</p>
          <p className="text-[13px] leading-relaxed text-muted-foreground">
            A Domain is a governance boundary; a Console is its human projection.
            Modules stay Domain-agnostic and are mounted, never owned. Consoles are
            living state — the dock reorders itself around what the event spine has
            actually observed, and returns to its resting arrangement when the noise
            stops.
          </p>
        </HtcCard>
      </div>
    </div>
  );
}
