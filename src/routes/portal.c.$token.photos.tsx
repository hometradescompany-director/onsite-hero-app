import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Suspense } from "react";
import { getCustomerPortalPhotos } from "@/modules/customer-portal/lib/portal.functions";

export const Route = createFileRoute("/portal/c/$token/photos")({
  head: () => ({ meta: [{ name: "robots", content: "noindex, nofollow" }] }),
  component: () => (
    <Suspense fallback={<div className="text-sm text-muted-foreground">Loading…</div>}>
      <PhotosGrid />
    </Suspense>
  ),
});

// job-photos is a public bucket.
const publicUrl = (path: string) =>
  `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/job-photos/${path}`;

function PhotosGrid() {
  const { token } = Route.useParams();
  const load = useServerFn(getCustomerPortalPhotos);
  const photos = useSuspenseQuery({
    queryKey: ["portal-photos", token],
    queryFn: () => load({ data: { token } }),
    staleTime: 30_000,
  }).data ?? [];

  if (!photos.length) {
    return <p className="text-sm text-muted-foreground">No photos yet — they'll appear here once your tradesperson uploads them.</p>;
  }

  return (
    <div className="grid grid-cols-2 gap-3">
      {photos.map((p) => (
        <figure key={p.id} className="rounded-2xl overflow-hidden border border-border bg-[var(--surface)]">
          <img
            src={publicUrl(p.storage_path)}
            alt={p.caption ?? p.job_title ?? "Job photo"}
            loading="lazy"
            className="w-full aspect-square object-cover"
          />
          {(p.caption || p.job_title) && (
            <figcaption className="px-3 py-2 text-[11px] text-muted-foreground">
              {p.job_title && <span className="font-medium text-foreground">{p.job_title}</span>}
              {p.caption && <span> · {p.caption}</span>}
            </figcaption>
          )}
        </figure>
      ))}
    </div>
  );
}
