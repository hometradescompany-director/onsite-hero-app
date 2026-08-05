import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState, LoadingState } from "@/components/htc-ui";
import { useAtlasContext } from "@/atlas/shell/AtlasContext";
import { BanterControls } from "@/modules/companions/components/BanterControls";
import { GalleryBanter } from "@/modules/companions/components/GalleryBanter";
import { PersonaChat } from "@/modules/companions/components/PersonaChat";
import { PortraitFrame } from "@/modules/companions/components/PortraitFrame";
import { getActiveEntityPage } from "@/modules/companions/registry/entities.functions";
import { toPersona } from "@/modules/companions/registry/to-persona";
import type { Persona } from "@/modules/companions/registry/personas";

export const Route = createFileRoute("/atlas/companions")({
  head: () => ({
    meta: [
      { title: "Companions — the interpretive lens of Atlas" },
      {
        name: "description",
        content:
          "The Mythic companions as they accompany, advise and challenge inside Atlas — each summoned against the job, property or customer in view.",
      },
      { property: "og:title", content: "Companions — the interpretive lens of Atlas" },
      { property: "og:description", content: "How Atlas interprets, advises and accompanies." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: CompanionsLens,
});

function CompanionsLens() {
  const { selection } = useAtlasContext();
  const [summoned, setSummoned] = useState<Persona | null>(null);

  const context = selection ? { kind: selection.kind, id: selection.id } : null;

  // The hall reads from the register a page at a time so it stays fast at
  // thousands of companions; held and dormant identities never appear here.
  const fetchPage = useServerFn(getActiveEntityPage);
  const hall = useInfiniteQuery({
    queryKey: ["companions-hall"],
    initialPageParam: 1,
    queryFn: ({ pageParam }) => fetchPage({ data: { page: pageParam as number, pageSize: 20 } }),
    getNextPageParam: (last) =>
      last.page * last.pageSize < last.total ? last.page + 1 : undefined,
  });

  const companions = useMemo(
    () => (hall.data?.pages ?? []).flatMap((p) => p.rows.map(toPersona)),
    [hall.data],
  );
  const total = hall.data?.pages[0]?.total ?? 0;

  return (
    <div>
      <PageHeader
        title="Companions"
        subtitle="The interpretive lens · how Atlas advises, challenges and accompanies"
      />

      <div className="px-4 pt-3 pb-16 space-y-5">
        <div className="glass flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
          <p className="text-[12px] text-muted-foreground">
            {context ? (
              <>
                Consulting on{" "}
                <span className="font-semibold text-foreground">
                  {selection?.label ?? context.id}
                </span>{" "}
                ({context.kind}). Each companion keeps a separate thread per subject.
              </>
            ) : (
              <>No Atlas subject selected — companions will speak generally.</>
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
            title="No companions are awake"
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
                  {hall.isFetchingNextPage ? "Summoning…" : "Show more companions"}
                </button>
              ) : null}
            </div>
          </>
        )}
      </div>

      <GalleryBanter summonedSlug={summoned?.slug ?? null} />
      <PersonaChat persona={summoned} context={context} onClose={() => setSummoned(null)} />
    </div>
  );
}
