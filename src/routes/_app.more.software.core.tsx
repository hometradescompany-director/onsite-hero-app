// Software Hub — the core view across the whole software circumference.
import { createFileRoute, Link } from "@tanstack/react-router";
import { AlertTriangle, ExternalLink, Orbit, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { HtcCard, MetricCard, SectionHeader } from "@/components/htc";
import { Chip } from "@/components/software/primitives";
import {
  CORE_CONSTELLATION,
  coreConstellationSummary,
  findCoreStars,
  type ConstellationStanding,
} from "@/modules/software/core-constellation";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/more/software/core")({
  head: () => ({
    meta: [
      { title: "Core Constellation — Atlas" },
      {
        name: "description",
        content:
          "One bounded projection across Atlas federation identities and observed repository embodiments.",
      },
    ],
  }),
  component: CoreConstellationPage,
});

const STANDING_TONE: Record<ConstellationStanding, string> = {
  reconciled: "text-emerald-400 border-emerald-500/30 bg-emerald-500/10",
  repository_only: "text-amber-300 border-amber-400/30 bg-amber-400/10",
  federation_only: "text-sky-300 border-sky-400/30 bg-sky-400/10",
};

function label(value: string) {
  return value.replace(/_/g, " ");
}

function CoreConstellationPage() {
  const [query, setQuery] = useState("");
  const stars = useMemo(() => findCoreStars(query), [query]);
  const summary = coreConstellationSummary();

  return (
    <div className="space-y-6 pb-6">
      <SectionHeader eyebrow="Atlas core" title="Constellation reconciliation" />

      <HtcCard variant="glass" className="p-4 space-y-2">
        <p className="text-[13px] leading-relaxed text-muted-foreground">
          The circumference arrives from many directions. This view joins the existing
          Product Federation Registry to observed repository embodiments without becoming
          another truth store. Select any star to inspect its identity, authority, edge,
          evidence and typed absences.
        </p>
        <p className="text-[11px] font-mono text-muted-foreground">
          Identity · Events · Relationships · Evidence · Stewardship · inspection only
        </p>
      </HtcCard>

      <div className="grid grid-cols-2 gap-3">
        <MetricCard label="Visible stars" value={summary.total} icon={Orbit} />
        <MetricCard label="Reconciled" value={summary.reconciled} icon={Orbit} tone="info" />
        <MetricCard
          label="Repository only"
          value={summary.repositoryOnly}
          icon={AlertTriangle}
          tone="warning"
        />
        <MetricCard
          label="Federation only"
          value={summary.federationOnly}
          icon={AlertTriangle}
          tone="muted"
        />
      </div>

      <label className="surface flex items-center gap-2 rounded-2xl border border-border px-3 py-2.5">
        <Search className="h-4 w-4 text-muted-foreground" />
        <span className="sr-only">Find a star</span>
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Find any project, repository, owner or standing…"
          className="min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-muted-foreground"
        />
      </label>

      <section className="space-y-3">
        <SectionHeader
          eyebrow="Circumference → core"
          title={query ? `${stars.length} matching stars` : "All visible stars"}
        />

        {stars.map((star) => (
          <HtcCard key={star.id} variant="glass" className="p-4 space-y-3">
            <div className="flex flex-wrap items-start gap-2">
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-semibold">{star.displayName}</p>
                <p className="text-[10px] font-mono text-muted-foreground">
                  {star.softwareId}
                </p>
              </div>
              <Chip className={cn(STANDING_TONE[star.standing])}>
                {label(star.standing)}
              </Chip>
              {star.classification && <Chip>{label(star.classification)}</Chip>}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <p className="text-[9.5px] uppercase tracking-[0.16em] text-muted-foreground/70">
                  Repository embodiment
                </p>
                <p className="mt-1 break-all text-[11.5px] text-muted-foreground">
                  {star.repositoryFullName ?? "cannot-locate in current GitHub observation"}
                </p>
              </div>
              <div>
                <p className="text-[9.5px] uppercase tracking-[0.16em] text-muted-foreground/70">
                  Authority and edge
                </p>
                <p className="mt-1 text-[11.5px] text-muted-foreground">
                  truth owner: {star.truthOwner ?? "not-yet-declared"} · Atlas edge:{" "}
                  {star.edgeState ?? "not-yet-declared"}
                </p>
              </div>
            </div>

            {star.evidence.length > 0 && (
              <div>
                <p className="text-[9.5px] uppercase tracking-[0.16em] text-muted-foreground/70">
                  Evidence
                </p>
                <ul className="mt-1 space-y-0.5">
                  {star.evidence.map((item) => (
                    <li key={item} className="break-all text-[10.5px] font-mono text-muted-foreground">
                      — {item}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {star.absences.length > 0 && (
              <div>
                <p className="text-[9.5px] uppercase tracking-[0.16em] text-amber-400/80">
                  Unresolved / typed absence
                </p>
                <ul className="mt-1 space-y-0.5">
                  {star.absences.map((item) => (
                    <li key={item} className="text-[11px] text-amber-300/90">
                      — {item}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {star.route && (
              <Link
                to={star.route}
                className="inline-flex items-center gap-1 text-[11.5px] text-primary"
              >
                Open Atlas projection <ExternalLink className="h-3 w-3" />
              </Link>
            )}
          </HtcCard>
        ))}

        {stars.length === 0 && (
          <HtcCard variant="quiet" className="p-5 text-center text-sm text-muted-foreground">
            No visible star matches that query. This is a lookup result, not proof that
            the identity never existed.
          </HtcCard>
        )}
      </section>
    </div>
  );
}
