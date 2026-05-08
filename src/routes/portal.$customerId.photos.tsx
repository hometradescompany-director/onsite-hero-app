import { createFileRoute } from "@tanstack/react-router";
import { useStore } from "@/lib/store";
import { Camera } from "lucide-react";

export const Route = createFileRoute("/portal/$customerId/photos")({ component: PortalPhotos });

function PortalPhotos() {
  const { customerId } = Route.useParams();
  const jobs = useStore((s) => s.jobs.filter((j) => j.customerId === customerId));
  const photos = useStore((s) => s.photos.filter((p) => jobs.some((j) => j.id === p.jobId)));

  const byJob = jobs.map((j) => ({
    job: j,
    before: photos.filter((p) => p.jobId === j.id && p.kind === "before"),
    after: photos.filter((p) => p.jobId === j.id && p.kind === "after"),
  }));

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold">Before & after</h2>
        <p className="text-xs text-muted-foreground">Photos from your jobs — share-ready.</p>
      </div>

      {photos.length === 0 && (
        <div className="rounded-2xl border border-dashed border-border p-8 text-center">
          <Camera className="h-6 w-6 mx-auto text-muted-foreground" />
          <p className="text-sm mt-2">No photos uploaded yet</p>
          <p className="text-xs text-muted-foreground">Your tradie will add them as work progresses.</p>
        </div>
      )}

      {byJob.filter((b) => b.before.length || b.after.length).map(({ job, before, after }) => (
        <section key={job.id}>
          <h3 className="text-sm font-semibold mb-2">{job.title}</h3>
          <PhotoRow label="Before" items={before} />
          <PhotoRow label="After" items={after} />
        </section>
      ))}
    </div>
  );
}

function PhotoRow({ label, items }: { label: string; items: { id: string; dataUrl: string }[] }) {
  if (items.length === 0) return null;
  return (
    <div className="mb-3">
      <p className="text-[11px] uppercase tracking-wider text-muted-foreground mb-1.5">{label}</p>
      <div className="grid grid-cols-3 gap-2">
        {items.map((p) => (
          <a key={p.id} href={p.dataUrl} target="_blank" rel="noreferrer" className="aspect-square rounded-xl overflow-hidden border border-border bg-[var(--muted)]">
            <img src={p.dataUrl} alt="" className="w-full h-full object-cover" />
          </a>
        ))}
      </div>
    </div>
  );
}
