// Software Hub — Changes. A pull request is a proposed state transition.
import { createFileRoute } from "@tanstack/react-router";
import { HtcCard, SectionHeader } from "@/components/htc";
import { Chip, FieldValue, KV, MockedBadge } from "@/components/software/primitives";
import {
  CHANGES,
  DECISIONS,
  DEPLOYMENTS,
  EVENTS,
  OBSERVATIONS,
  THRESHOLDS,
  nodeLabel,
} from "@/modules/software/registry";

export const Route = createFileRoute("/_app/more/software/changes")({
  head: () => ({
    meta: [
      { title: "Software Changes — Atlas" },
      { name: "description", content: "Branches, commits, pull requests and releases as proposed state transitions with their decision, event, deployment and observation chain." },
      { property: "og:title", content: "Software Changes — Atlas" },
      { property: "og:description", content: "Purpose → Decision → Branch → Commits → Pull Request → Review → Merge → Deployment → Observation, traversable in both directions." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ChangesPage,
});

function ChangesPage() {
  return (
    <div className="space-y-6 pb-6">
      <SectionHeader eyebrow="Proposed transitions" title="Changes" />
      <div className="space-y-2.5">
        {CHANGES.map((c) => {
          const dec = DECISIONS.find((d) => d.id === c.decisionId);
          const dep = DEPLOYMENTS.find((d) => d.id === c.deploymentId);
          const evs = EVENTS.filter((e) => c.eventIds.includes(e.id));
          const obs = OBSERVATIONS.filter((o) => c.observationIds.includes(o.id));
          return (
            <HtcCard key={c.id} variant="glass" className="p-4 space-y-2.5">
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <p className="text-[13.5px] font-semibold">{c.title}</p>
                  <p className="text-[10.5px] font-mono text-muted-foreground">
                    {c.reference} · {nodeLabel(c.repositoryId)}
                  </p>
                </div>
                <Chip>{c.kind}</Chip>
                <Chip>{c.state}</Chip>
                {c.mocked && <MockedBadge note={c.note} />}
              </div>

              {c.note && <p className="text-[11.5px] italic text-muted-foreground">{c.note}</p>}

              <KV label="Chain">
                <div className="flex flex-wrap items-center gap-1 text-[11px] text-muted-foreground">
                  <Chip>{dec ? "decision" : "decision unknown"}</Chip>
                  <span>→</span>
                  <Chip>{c.kind}</Chip>
                  <span>→</span>
                  <Chip>{evs.length ? `${evs.length} event(s)` : "no event recorded"}</Chip>
                  <span>→</span>
                  <Chip>{dep ? "deployed" : "not deployed"}</Chip>
                  <span>→</span>
                  <Chip>{obs.length ? `${obs.length} observation(s)` : "no observation yet"}</Chip>
                </div>
              </KV>

              {dec && (
                <KV label="Authorising decision">
                  <p className="text-[11.5px] text-muted-foreground">{dec.question}</p>
                </KV>
              )}
              {dep && (
                <KV label="Deployment">
                  <FieldValue field={dep.version} />
                </KV>
              )}
              {obs.length > 0 && (
                <KV label="Consequence observed">
                  <ul className="space-y-0.5">
                    {obs.map((o) => (
                      <li key={o.id} className="text-[11.5px] text-muted-foreground">— {o.statement}</li>
                    ))}
                  </ul>
                </KV>
              )}
            </HtcCard>
          );
        })}
      </div>

      <section>
        <SectionHeader eyebrow="Threshold guardians" title="Boundaries a change can cross" />
        <div className="space-y-2">
          {THRESHOLDS.map((t) => (
            <HtcCard key={t.id} variant="quiet" className="p-3.5">
              <div className="flex items-center gap-1.5">
                <Chip>{t.from}</Chip>
                <span className="text-muted-foreground/60">→</span>
                <Chip>{t.to}</Chip>
                <Chip className="ml-auto">{t.reversible ? "reversible" : "irreversible"}</Chip>
              </div>
              <p className="mt-1.5 text-[11.5px] text-muted-foreground">
                <span className="text-foreground/70">Guarded by:</span> {t.guardedBy}
              </p>
              <div className="mt-1 text-[11.5px]">
                <span className="text-foreground/70">Authorised by: </span>
                <FieldValue field={t.authorisedBy} />
              </div>
              <p className="mt-1 text-[11px] italic text-muted-foreground">{t.note}</p>
            </HtcCard>
          ))}
        </div>
      </section>
    </div>
  );
}
