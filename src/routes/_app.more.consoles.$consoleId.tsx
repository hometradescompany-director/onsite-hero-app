// A single Console — the living surface of one Domain.
//
// Mounts are ranked by observed activity (recency-weighted) rather than
// by a fixed menu order, so the Console answers "what needs attention?"
// before "what exists?".
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Activity, ChevronRight, Radio, Layers } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { HtcCard, SectionHeader, LivePulse, MetricCard } from "@/components/htc";
import {
  CONSOLE_MANIFEST, getConsole, getDomain, consolesForDomain,
  matchesPattern, rankMounts, type MountPresentation,
} from "@/modules/consoles";
import { listRecentSystemEvents } from "@/modules/steward/lib/list.functions";
import { DOMAIN_ACCENT, DOMAIN_ICON } from "./_app.more.consoles.index";
import { IncubationPostureCard } from "@/components/atlas/IncubationPostureCard";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/more/consoles/$consoleId")({
  component: ConsoleSurface,
  loader: ({ params }) => {
    const c = getConsole(params.consoleId);
    if (!c) throw notFound();
    return c;
  },
  head: ({ loaderData }) => {
    const name = loaderData?.name ?? "Console";
    return {
      meta: [
        { title: `${name} Console · HTC Hub` },
        { name: "description", content: loaderData?.purpose ?? "A living console surface within the HTC Hub operating system." },
        { property: "og:title", content: `${name} Console · HTC Hub` },
        { property: "og:description", content: loaderData?.purpose ?? "A living console surface within the HTC Hub operating system." },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary" },
      ],
    };
  },
});

const PRESENTATION_LABEL: Record<MountPresentation, string> = {
  fullscreen: "Primary surface",
  dock: "Docked",
  panel: "Side panel",
  ambient: "Ambient",
};

function ConsoleSurface() {
  const { consoleId } = Route.useParams();
  const def = getConsole(consoleId)!;
  const domain = getDomain(def.domainId)!;
  const siblings = consolesForDomain(def.domainId);
  const Icon = DOMAIN_ICON[domain.id];

  const listEvents = useServerFn(listRecentSystemEvents);
  const { data } = useQuery({
    queryKey: ["console-events", consoleId],
    queryFn: () => listEvents({ data: { limit: 200 } }),
    staleTime: 30_000,
  });
  const events = data?.events ?? [];

  const domainEvents = useMemo(
    () => events.filter((e) => domain.subscribedEventPatterns.some((p) => matchesPattern(e.name, p))),
    [events, domain],
  );

  const ranked = useMemo(
    () =>
      rankMounts(
        def.mounts,
        events.map((e) => ({ name: e.name, occurredAt: new Date(e.occurred_at).getTime() })),
      ),
    [def, events],
  );

  const anyLive = ranked.some((m) => m.activity > 0);

  return (
    <div className="pb-8">
      <PageHeader title={def.name} subtitle={`${domain.name} · ${domain.tagline}`} back="/more/consoles" />

      <div className="px-4 pt-4 space-y-6 animate-rise">
        <HtcCard variant="elevated" className="p-5 relative overflow-hidden">
          <div className={cn("absolute -right-16 -top-16 h-52 w-52 rounded-full blur-3xl opacity-20", DOMAIN_ACCENT[domain.id])} />
          <div className="relative flex items-start gap-3">
            <span className={cn("grid place-items-center h-12 w-12 rounded-2xl border shrink-0", DOMAIN_ACCENT[domain.id])}>
              <Icon className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <p className="font-semibold text-[16px]">{def.name}</p>
                {anyLive && <LivePulse label="Reordering live" />}
              </div>
              <p className="text-[12.5px] text-muted-foreground leading-relaxed mt-0.5">{def.purpose}</p>
            </div>
          </div>
        </HtcCard>

        <div className="grid grid-cols-2 gap-3">
          <MetricCard label="Mounted modules" value={def.mounts.length} icon={Layers} hint="Bound, never owned" />
          <MetricCard
            label="Domain signal"
            value={domainEvents.length}
            icon={Activity}
            tone="info"
            hint="recent events"
            live={domainEvents.length > 0}
          />
        </div>

        {domain.id === "steward" && <IncubationPostureCard />}



        <section>
          <SectionHeader
            eyebrow="Living dock"
            title="Modules by salience"
            live={anyLive}
          />
          <div className="space-y-2.5">
            {ranked.map((m) => {
              const body = (
                <HtcCard
                  variant={m.presentation === "fullscreen" ? "glass" : "quiet"}
                  interactive={!!m.binding.to}
                  className="p-3.5"
                >
                  <div className="flex items-start gap-3">
                    <span
                      className={cn(
                        "grid place-items-center h-10 w-10 rounded-xl shrink-0 border",
                        m.activity > 0 ? DOMAIN_ACCENT[domain.id] : "bg-muted/40 text-muted-foreground border-border",
                      )}
                    >
                      <Radio className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="font-semibold text-[14px] truncate">{m.binding.label}</p>
                        {m.activity > 0 && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-primary/15 text-primary border border-primary/25">
                            {m.activity} signal{m.activity === 1 ? "" : "s"}
                          </span>
                        )}
                      </div>
                      <p className="text-[11.5px] text-muted-foreground truncate">{m.binding.blurb}</p>
                      <p className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground/70 mt-1.5">
                        {PRESENTATION_LABEL[m.presentation]}
                        {!m.binding.to && " · no surface yet"}
                      </p>
                    </div>
                    {m.binding.to && <ChevronRight className="h-4 w-4 text-muted-foreground/50 self-center shrink-0" />}
                  </div>
                </HtcCard>
              );
              return m.binding.to ? (
                <Link key={m.moduleId} to={m.binding.to} className="block">{body}</Link>
              ) : (
                <div key={m.moduleId}>{body}</div>
              );
            })}
          </div>
        </section>

        {siblings.length > 1 && (
          <section>
            <SectionHeader eyebrow="Same domain" title="Other consoles" />
            <div className="grid grid-cols-2 gap-2.5">
              {siblings.filter((s) => s.id !== def.id).map((s) => (
                <Link key={s.id} to="/more/consoles/$consoleId" params={{ consoleId: s.id }}>
                  <HtcCard variant="quiet" interactive className="p-3">
                    <p className="text-[13px] font-semibold">{s.name}</p>
                    <p className="text-[11px] text-muted-foreground line-clamp-2">{s.purpose}</p>
                  </HtcCard>
                </Link>
              ))}
            </div>
          </section>
        )}

        <section>
          <SectionHeader eyebrow="Governance" title="What this domain owns" />
          <HtcCard variant="quiet" className="p-4 space-y-3">
            <div>
              <p className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground mb-1.5">Owned registries</p>
              <div className="flex flex-wrap gap-1">
                {domain.ownedRegistries.map((r) => (
                  <span key={r} className="text-[10px] px-1.5 py-0.5 rounded-md bg-muted/50 text-muted-foreground font-mono">{r}</span>
                ))}
              </div>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground mb-1.5">Subscribed patterns</p>
              <div className="flex flex-wrap gap-1">
                {domain.subscribedEventPatterns.map((p) => (
                  <span key={p} className="text-[10px] px-1.5 py-0.5 rounded-md bg-primary/10 text-primary font-mono">{p}</span>
                ))}
              </div>
            </div>
          </HtcCard>
        </section>

        <section>
          <SectionHeader eyebrow="Evidence" title="Recent domain events" />
          <HtcCard variant="quiet" className="p-1.5">
            {domainEvents.length === 0 ? (
              <p className="text-[12.5px] text-muted-foreground p-3">
                Nothing observed in this domain yet. The dock is at rest.
              </p>
            ) : (
              <ul className="divide-y divide-border/60">
                {domainEvents.slice(0, 8).map((e) => (
                  <li key={e.id} className="flex items-center justify-between gap-3 px-2.5 py-2">
                    <span className="text-[12px] font-mono truncate">{e.name}</span>
                    <span className="text-[10.5px] text-muted-foreground shrink-0">
                      {new Date(e.occurred_at).toLocaleString("en-AU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </HtcCard>
        </section>

        <p className="text-[11px] text-muted-foreground px-1">
          Console manifest v{CONSOLE_MANIFEST.version} · {def.id}
        </p>
      </div>
    </div>
  );
}
