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

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {personas.map((persona, index) => (
            <PortraitFrame
              key={persona.slug}
              persona={persona}
              eager={index < 5}
              onSummon={setSummoned}
            />
          ))}
        </div>
      </div>

      <GalleryBanter summonedSlug={summoned?.slug ?? null} />
      <PersonaChat persona={summoned} context={context} onClose={() => setSummoned(null)} />
    </div>
  );
}
