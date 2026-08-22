// Software Hub — Agents. Identity may flex; authority stays explicit.
import { createFileRoute } from "@tanstack/react-router";
import { HtcCard, SectionHeader } from "@/components/htc";
import { Chip, KV } from "@/components/software/primitives";
import { AGENTS, nodeLabel } from "@/modules/software/registry";

export const Route = createFileRoute("/_app/more/software/agents")({
  head: () => ({
    meta: [
      { title: "Software Agents — Atlas" },
      { name: "description", content: "Agent identities in the software domain with permissions, current authority, allowed and prohibited actions, and consequence boundary." },
      { property: "og:title", content: "Software Agents — Atlas" },
      { property: "og:description", content: "An agent is not a decorative assistant. Its authority is declared, bounded and auditable." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AgentsPage,
});

const AUTHORITY_TONE: Record<string, string> = {
  none: "border-muted-foreground/30 bg-muted/40 text-muted-foreground",
  observe: "border-sky-500/30 bg-sky-500/10 text-sky-400",
  propose: "border-emerald-500/30 bg-emerald-500/10 text-emerald-400",
  "act-bounded": "border-amber-500/30 bg-amber-500/10 text-amber-400",
  "act-delegated": "border-rose-500/30 bg-rose-500/10 text-rose-400",
};

function AgentsPage() {
  return (
    <div className="space-y-6 pb-6">
      <SectionHeader eyebrow="Authority is explicit" title="Agents" />
      {AGENTS.map((a) => (
        <HtcCard key={a.id} variant="glass" className="p-4 space-y-2.5">
          <div className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-semibold">{a.name}</p>
              <p className="text-[11.5px] text-muted-foreground leading-snug">{a.purpose}</p>
            </div>
            <Chip className={AUTHORITY_TONE[a.currentAuthority]}>{a.currentAuthority}</Chip>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <KV label="Allowed">
              <ul className="space-y-0.5">
                {a.allowedActions.length ? (
                  a.allowedActions.map((x) => (
                    <li key={x} className="text-[11.5px] text-emerald-400/90">— {x}</li>
                  ))
                ) : (
                  <li className="text-[11.5px] text-muted-foreground italic">None granted.</li>
                )}
              </ul>
            </KV>
            <KV label="Prohibited">
              <ul className="space-y-0.5">
                {a.prohibitedActions.length ? (
                  a.prohibitedActions.map((x) => (
                    <li key={x} className="text-[11.5px] text-rose-400/90">— {x}</li>
                  ))
                ) : (
                  <li className="text-[11.5px] text-muted-foreground italic">Not declared.</li>
                )}
              </ul>
            </KV>
          </div>

          <KV label="Permissions">
            <div className="flex flex-wrap gap-1">
              {a.permissions.length ? (
                a.permissions.map((p) => <Chip key={p}>{p}</Chip>)
              ) : (
                <span className="text-[11.5px] text-amber-400/90">
                  No permissions declared inside Atlas.
                </span>
              )}
            </div>
          </KV>

          <div className="grid grid-cols-2 gap-3">
            <KV label="Domains">
              <p className="text-[11.5px] text-muted-foreground">{a.connectedDomains.join(" · ")}</p>
            </KV>
            <KV label="Repositories">
              <p className="text-[11.5px] text-muted-foreground">
                {a.connectedRepositoryIds.length ? a.connectedRepositoryIds.map(nodeLabel).join(" · ") : "None"}
              </p>
            </KV>
          </div>

          <KV label="Recent actions">
            <ul className="space-y-0.5">
              {a.recentActions.length ? (
                a.recentActions.map((x) => (
                  <li key={x} className="text-[11.5px] text-muted-foreground">— {x}</li>
                ))
              ) : (
                <li className="text-[11.5px] text-muted-foreground italic">None observed by Atlas.</li>
              )}
            </ul>
          </KV>

          <KV label="Consequence boundary">
            <p className="text-[11.5px] text-muted-foreground leading-snug">{a.consequenceBoundary}</p>
          </KV>

          <Chip>{a.provenance.confidence} · {a.provenance.source}</Chip>
        </HtcCard>
      ))}
    </div>
  );
}
