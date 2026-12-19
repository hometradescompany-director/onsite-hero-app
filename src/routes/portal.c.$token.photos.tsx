// Portal Photos — Mission Control glassmorphism gallery.
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Suspense, useMemo } from "react";
import { Image as ImageIcon } from "lucide-react";
import { getCustomerPortalPhotos } from "@/modules/customer-portal/lib/portal.functions";
import { portalPhotoUrl } from "@/modules/customer-portal/lib/portal-photo";

export const Route = createFileRoute("/portal/c/$token/photos")({
  head: () => ({ meta: [{ name: "robots", content: "noindex, nofollow" }] }),
  component: PhotosPage,
});

function PhotosPage() {
  const { token } = Route.useParams();
  return (
    <Suspense fallback={<Skeleton />}>
      <PhotosGrid key={token} token={token} />
    </Suspense>
  );
}

function Header({ count }: { count: number }) {
  return (
    <header className="mb-4">
      <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Photo log</p>
      <div className="flex items-baseline justify-between gap-3 mt-0.5">
        <h1 className="text-xl font-semibold">Before, during, after</h1>
        <span className="text-[10px] uppercase tracking-widest text-signal glass px-2 py-1 rounded-full inline-flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-[var(--primary)] pulse-ring" />
          {count} frames
        </span>
      </div>
    </header>
  );
}

function Skeleton() {
  return (
    <>
      <Header count={0} />
      <div className="grid grid-cols-2 gap-3">
        {[0,1,2,3].map((i) => <div key={i} className="aspect-square rounded-2xl glass animate-pulse" />)}
      </div>
    </>
  );
}

function EmptyState() {
  return (
    <div className="glass-strong rounded-2xl p-8 text-center">
      <span className="mx-auto h-12 w-12 rounded-2xl glass grid place-items-center text-[var(--primary)]">
        <ImageIcon className="h-5 w-5" />
      </span>
      <p className="text-sm font-semibold mt-3">No photos yet</p>
      <p className="text-xs text-muted-foreground mt-1">
        Frames from your tradesperson will appear here as work progresses.
      </p>
    </div>
  );
}

export function createPhotoRenewalController(renew: () => Promise<unknown>) {
  const attempted = new Set<string>();
  let inFlight: Promise<unknown> | undefined;
  return {
    loaded(id: string) {
      attempted.delete(id);
    },
    failed(id: string) {
      if (attempted.has(id)) return;
      attempted.add(id);
      if (!inFlight) {
        inFlight = Promise.resolve().then(renew).catch(() => undefined).finally(() => {
          inFlight = undefined;
        });
      }
    },
  };
}

export function PhotosGrid({ token }: { token: string }) {
  const load = useServerFn(getCustomerPortalPhotos);
  const { data, refetch } = useSuspenseQuery({
    queryKey: ["portal-photos", token],
    queryFn: () => load({ data: { token } }),
    staleTime: 30_000,
    retry: false,
    refetchInterval: false,
    refetchIntervalInBackground: false,
  });
  const renewal = useMemo(
    () => createPhotoRenewalController(() => refetch({ cancelRefetch: false })),
    [refetch],
  );
  const photos = data ?? [];

  return (
    <>
      <Header count={photos.length} />
      {!photos.length ? <EmptyState /> : (
        <div className="grid grid-cols-2 gap-3">
          {photos.map((p) => (
            <figure
              key={p.id}
              className="group relative rounded-2xl overflow-hidden border hairline glass-strong"
            >
              <img
                src={portalPhotoUrl(token, p.id)}
                alt={
                  p.caption
                    ? p.job_title
                      ? `${p.caption} — ${p.job_title}`
                      : p.caption
                    : p.job_title
                      ? `Work completed at your property for ${p.job_title}`
                      : "Site record image from work carried out at your property"
                }
                loading="lazy"
                onLoad={() => renewal.loaded(p.id)}
                onError={() => renewal.failed(p.id)}
                className="w-full aspect-square object-cover transition-transform duration-500 group-active:scale-[1.02]"
              />
              {(p.caption || p.job_title) && (
                <figcaption className="absolute inset-x-0 bottom-0 p-2.5 text-[11px] backdrop-blur-md bg-[color-mix(in_oklab,var(--background)_60%,transparent)]">
                  {p.job_title && <p className="font-semibold text-foreground truncate">{p.job_title}</p>}
                  {p.caption && <p className="text-muted-foreground truncate">{p.caption}</p>}
                </figcaption>
              )}
            </figure>
          ))}
        </div>
      )}
    </>
  );
}
