import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState, LoadingState } from "@/components/htc-ui";
import { useAtlasContext } from "@/atlas/shell/AtlasContext";
import { BanterControls } from "@/modules/companions/components/BanterControls";
import { GalleryBanter } from "@/modules/companions/components/GalleryBanter";
import { PersonaChat } from "@/modules/companions/components/PersonaChat";
import { PortraitFrame } from "@/modules/companions/components/PortraitFrame";
import { TalkToAliceEntry } from "@/modules/companions/components/TalkToAliceEntry";
import { ALICE_PERSONA, matchesTalkToAlice } from "@/modules/companions/registry/alice";
import { getActiveEntityPage } from "@/modules/companions/registry/entities.functions";
import { toPersona } from "@/modules/companions/registry/to-persona";
import type { Persona } from "@/modules/companions/registry/personas";
import { HolonTemplateCard } from "@/modules/holons/components/HolonTemplateCard";
import { WisdomReceiptsPanel } from "@/components/saint-nick/WisdomReceiptsPanel";
import { ReconciliationClaimsPanel } from "@/components/holonarchy/ReconciliationClaimsPanel";
import { GenomeLabPanel } from "@/components/holon-genome/GenomeLabPanel";
import { HOLON_STAGE_LABEL, type HolonStage } from "@/modules/holons/stages";
import type { HolonSector, HolonSectorId, HolonTemplate } from "@/modules/holons/sectors";
import { listHolonTemplates } from "@/modules/holons/templates.functions";

const NO_TEMPLATES: HolonTemplate[] = [];
const NO_SECTORS: HolonSector[] = [];
const NO_KEYS: string[] = [];

export const Route = createFileRoute("/atlas/holons")({
  head: () => ({
    meta: [
      { title: "Holons — the occupational identity lens of Atlas" },
      {
        name: "description",
        content:
          "The founding registry of 187 template occupational identities across 12 sectors, alongside the evidence-bearing records Atlas already carries. Formerly published as Companions.",
      },
      { property: "og:title", content: "Holons — the occupational identity lens of Atlas" },
      {
        property: "og:description",
        content: "Template identities, founding wisdom cohort, and visible maturity standing.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  // `?chat=alice` opens the chat on arrival, so search and the landing page can link to it.
  validateSearch: (raw: Record<string, unknown>): { chat?: "alice" } =>
    raw["chat"] === "alice" ? { chat: "alice" } : {},
  component: HolonsLens,
});

type Tab = "registry" | "hall" | "receipts" | "reconciliation" | "genome";

function HolonsLens() {
  const { selection } = useAtlasContext();
  const [tab, setTab] = useState<Tab>("registry");
  const [summoned, setSummoned] = useState<Persona | null>(null);
  const [sector, setSector] = useState<HolonSectorId | "all">("all");
  const [query, setQuery] = useState("");
  const [inspected, setInspected] = useState<HolonTemplate | null>(null);
  const [cohortOnly, setCohortOnly] = useState(false);
  const [standing, setStanding] = useState<HolonStage | "all">("all");

  const { chat } = Route.useSearch();
  const navigate = Route.useNavigate();

  useEffect(() => {
    if (chat === "alice") setSummoned(ALICE_PERSONA);
  }, [chat]);

  const closeChat = () => {
    setSummoned(null);
    // Drop the shortcut from the address so the same link opens the chat again later.
    if (chat) {
      void navigate({ to: ".", search: ({ chat: _opened, ...rest }) => rest, replace: true });
    }
  };

  const context = selection ? { kind: selection.kind, id: selection.id } : null;

  // The founding registry is read from the server after the staff check; this
  // page's own code holds no identities.
  const fetchRegistry = useServerFn(listHolonTemplates);
  const registry = useQuery({ queryKey: ["holons-registry"], queryFn: () => fetchRegistry() });
  const allTemplates = registry.data?.templates ?? NO_TEMPLATES;
  const sectors = registry.data?.sectors ?? NO_SECTORS;
  const firstCohortKeys = registry.data?.firstCohortKeys ?? NO_KEYS;

  const templates = useMemo(() => {
    const q = query.trim().toLowerCase();
    let rows = q
      ? allTemplates.filter(
          (t) =>
            t.displayName.toLowerCase().includes(q) ||
            t.identityKey.includes(q) ||
            (t.branch ?? "").toLowerCase().includes(q),
        )
      : allTemplates;
    if (sector !== "all") rows = rows.filter((t) => t.sector === sector);
    if (standing !== "all") rows = rows.filter((t) => t.maturityState === standing);
    if (cohortOnly) {
      const keys = new Set<string>(firstCohortKeys);
      rows = rows.filter((t) => keys.has(t.identityKey));
    }
    return rows;
  }, [allTemplates, firstCohortKeys, query, sector, cohortOnly, standing]);

  // The evidence-bearing hall reads from the register a page at a time; held
  // and dormant identities never appear here.
  const fetchPage = useServerFn(getActiveEntityPage);
  const hall = useInfiniteQuery({
    queryKey: ["holons-hall"],
    initialPageParam: 1,
    queryFn: ({ pageParam }) => fetchPage({ data: { page: pageParam as number, pageSize: 20 } }),
    getNextPageParam: (last) => (last.page * last.pageSize < last.total ? last.page + 1 : undefined),
    enabled: tab === "hall",
  });

  const companions = useMemo(
    () => (hall.data?.pages ?? []).flatMap((p) => p.rows.map(toPersona)),
    [hall.data],
  );
  const total = hall.data?.pages[0]?.total ?? 0;

  return (
    <div>
      <PageHeader
        title="Holons"
        subtitle="Occupational identities · formerly published as Companions · standing is always visible"
      />

      <div className="space-y-5 px-4 pb-16 pt-3">
        <TalkToAliceEntry onTalk={setSummoned} />

        <div className="glass flex flex-wrap items-center gap-2 rounded-2xl p-2">
          {(
            [
              ["registry", registry.data ? `Founding registry (${allTemplates.length})` : "Founding registry"],
              ["hall", "Evidence-bearing records"],
              ["receipts", "Saint Nick receipts"],
              ["reconciliation", "Reconciliation ledger"],
              ["genome", "Genome lab"],
            ] as [Tab, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`min-h-11 rounded-xl px-3 py-2 text-[12px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                tab === id
                  ? "gradient-primary text-primary-foreground shadow-glow"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === "genome" ? (
          <GenomeLabPanel />
        ) : tab === "reconciliation" ? (
          <ReconciliationClaimsPanel />
        ) : tab === "receipts" ? (
          <WisdomReceiptsPanel />

        ) : tab === "registry" ? (
          <>
            <div className="glass space-y-3 rounded-2xl p-4">
              <p className="text-[12px] leading-snug text-muted-foreground">
                {registry.data
                  ? `${allTemplates.length} template identities across ${sectors.length} sectors. `
                  : null}
                These are inspectable scaffolds, not live agents: a template holds no memory, no
                evidence and no authority, and cannot answer as a practitioner.
              </p>
              <div className="flex flex-wrap gap-2">
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search identities…"
                  aria-label="Search Holon templates"
                  className="min-h-11 min-w-[180px] flex-1 rounded-xl border border-border/60 bg-card/40 px-3 py-2 text-[12px] outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
                <select
                  value={sector}
                  onChange={(e) => setSector(e.target.value as HolonSectorId | "all")}
                  aria-label="Filter by sector"
                  className="min-h-11 rounded-xl border border-border/60 bg-card/40 px-3 py-2 text-[12px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <option value="all">All sectors</option>
                  {sectors.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.number}. {s.title}
                    </option>
                  ))}
                </select>
                <select
                  value={standing}
                  onChange={(e) => setStanding(e.target.value as HolonStage | "all")}
                  aria-label="Filter by standing"
                  className="min-h-11 rounded-xl border border-border/60 bg-card/40 px-3 py-2 text-[12px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <option value="all">Any standing</option>
                  {(Object.keys(HOLON_STAGE_LABEL) as HolonStage[]).map((s) => (
                    <option key={s} value={s}>
                      {HOLON_STAGE_LABEL[s]}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setCohortOnly((v) => !v)}
                  aria-pressed={cohortOnly}
                  className={`min-h-11 rounded-xl border px-3 py-2 text-[12px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                    cohortOnly
                      ? "border-primary/50 bg-primary/10 text-primary"
                      : "border-border/60 text-muted-foreground hover:text-foreground"
                  }`}
                >
                  First construction cohort (20)
                </button>
              </div>
            </div>

            {inspected ? (
              <div className="glass space-y-2 rounded-2xl border border-border/60 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-semibold">{inspected.displayName}</h2>
                    <p className="text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
                      No. {inspected.number} ·{" "}
                      {sectors.find((s) => s.id === inspected.sector)?.title}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setInspected(null)}
                    aria-label="Close template details"
                    className="min-h-11 min-w-11 rounded-xl border border-border/60 px-3 py-1.5 text-[11px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    Close
                  </button>
                </div>
                <p className="text-[12px] leading-snug text-muted-foreground">
                  Template standing. Occupational knowledge, jurisdiction and licensing mappings,
                  evidence and finished visual research are all recorded as known absences — no
                  advisory or delegated capability is available from this record.
                </p>
              </div>
            ) : null}

            {matchesTalkToAlice(query) ? (
              <div
                data-testid="talk-to-alice-search-result"
                className="glass grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border border-primary/40 p-4"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold">Talk to Alice</p>
                  <p className="text-[12px] leading-snug text-muted-foreground">
                    Conversation only · Alice holds no professional or delegated authority.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSummoned(ALICE_PERSONA)}
                  className="min-h-11 shrink-0 rounded-xl gradient-primary px-4 py-2 text-[13px] font-semibold text-primary-foreground shadow-glow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Open chat
                </button>
              </div>
            ) : null}

            {registry.isLoading ? (
              <LoadingState label="Reading the founding registry…" />
            ) : registry.isError ? (
              <EmptyState
                title="The founding registry could not be read"
                description="Sign in as staff to see it, or try again."
              />
            ) : templates.length === 0 ? (
              <EmptyState
                title="No template matches that search"
                description="Try a sector, a trade name, or clear the first-cohort filter."
              />
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {templates.map((t) => (
                  <HolonTemplateCard
                    key={t.identityKey}
                    template={t}
                    onSelect={setInspected}
                    selected={inspected?.identityKey === t.identityKey}
                  />
                ))}
              </div>
            )}
          </>
        ) : (
          <>
            <div className="glass flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
              <p className="text-[12px] text-muted-foreground">
                {context ? (
                  <>
                    Consulting on{" "}
                    <span className="font-semibold text-foreground">
                      {selection?.label ?? context.id}
                    </span>{" "}
                    ({context.kind}). Each record keeps a separate thread per subject.
                  </>
                ) : (
                  <>No Atlas subject selected — these records will speak generally.</>
                )}
              </p>
              <BanterControls />
            </div>

            {hall.isLoading ? (
              <LoadingState label="Waking the hall…" />
            ) : hall.isError ? (
              <EmptyState
                title="The hall could not be read"
                description={(hall.error as Error).message}
              />
            ) : companions.length === 0 ? (
              <EmptyState
                title="No records are awake"
                description="Identities are held or dormant until a stewardship place opens."
              />
            ) : (
              <>
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
                  {companions.map((persona, index) => (
                    <PortraitFrame
                      key={persona.slug}
                      persona={persona}
                      eager={index < 5}
                      onSummon={setSummoned}
                    />
                  ))}
                </div>
                <div className="flex flex-col items-center gap-2 pt-2">
                  <p className="text-[11px] text-muted-foreground">
                    {companions.length} of {total} awake
                  </p>
                  {hall.hasNextPage ? (
                    <button
                      type="button"
                      onClick={() => hall.fetchNextPage()}
                      disabled={hall.isFetchingNextPage}
                      className="rounded-xl border border-border bg-secondary px-4 py-2 text-xs font-medium disabled:opacity-60"
                    >
                      {hall.isFetchingNextPage ? "Summoning…" : "Show more records"}
                    </button>
                  ) : null}
                </div>
              </>
            )}
          </>
        )}
      </div>

      <GalleryBanter summonedSlug={summoned?.slug ?? null} />
      <PersonaChat persona={summoned} context={context} onClose={closeChat} />
    </div>
  );
}
