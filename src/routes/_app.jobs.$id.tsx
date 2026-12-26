import { pageHead } from "@/lib/site";
import { createFileRoute, notFound, useRouter } from "@tanstack/react-router";
import { useRef } from "react";
import { useStore, customerById, fmtDate, fmtTime, fmtMoney, JOB_STATUSES, store, uid, type JobStatus } from "@/lib/store";
import { PageHeader } from "@/components/PageHeader";
import { StatusBadge, toneForJob } from "@/components/StatusBadge";
import { Camera, MapPin, MessageSquare, Phone, Trash2 } from "lucide-react";
import { recordEvent } from "@/modules/steward";
import { PermissionButton } from "@/modules/permissions";

const JOB_STATUS_EVENT: Record<string, string> = {
  "Scheduled": "job.scheduled",
  "In progress": "job.started",
  "Completed": "job.completed",
  "On hold": "job.status_changed",
  "Invoiced": "job.status_changed",
};

export const Route = createFileRoute("/_app/jobs/$id")({
  head: () => pageHead("Job record", "One job's scope, schedule, photos, costs and status history in Atlas."),
  component: JobDetail,
  notFoundComponent: () => <div className="p-6 text-center text-muted-foreground">Job not found.</div>,
  loader: ({ params }) => {
    const job = store.get().jobs.find((j) => j.id === params.id);
    if (!job) throw notFound();
    return { job };
  },
});

function JobDetail() {
  const { id } = Route.useParams();
  const router = useRouter();
  const job = useStore((s) => s.jobs.find((j) => j.id === id))!;
  const photos = useStore((s) => s.photos.filter((p) => p.jobId === id));
  const c = customerById(job.customerId);
  const fileBefore = useRef<HTMLInputElement>(null);
  const fileAfter = useRef<HTMLInputElement>(null);

  const setStatus = (status: JobStatus) => {
    if (status === job.status) return;
    const from = job.status;
    store.set((s) => ({ ...s, jobs: s.jobs.map((j) => j.id === id ? { ...j, status } : j) }));
    recordEvent({ name: JOB_STATUS_EVENT[status] ?? "job.status_changed", pillar: "operations", cellKind: "job", cellId: id, payload: { from, to: status } });
  };

  const addDeposit = () => {
    const amt = parseFloat(prompt("Deposit amount received ($)?", String(Math.max(0, job.depositRequired - job.depositReceived))) || "0");
    if (!amt) return;
    store.set((s) => ({ ...s, jobs: s.jobs.map((j) => j.id === id ? { ...j, depositReceived: j.depositReceived + amt } : j) }));
    recordEvent({ name: "deposit.received", pillar: "operations", cellKind: "job", cellId: id, payload: { amount: amt, customerId: job.customerId } });
  };

  const handlePhoto = (kind: "before" | "after") => (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      store.set((s) => ({ ...s, photos: [...s.photos, { id: uid(), jobId: id, kind, dataUrl: String(reader.result), createdAt: Date.now() }] }));
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const removePhoto = (pid: string) => store.set((s) => ({ ...s, photos: s.photos.filter((p) => p.id !== pid) }));

  const before = photos.filter((p) => p.kind === "before");
  const after = photos.filter((p) => p.kind === "after");
  const depositOutstanding = Math.max(0, job.depositRequired - job.depositReceived);

  return (
    <div>
      <PageHeader title={job.title} subtitle={`${job.category} · ${c?.name ?? ""}`} back="/jobs" />

      <div className="px-4 pt-4 space-y-4">
        <div className="surface rounded-2xl p-4 border border-border shadow-card space-y-3">
          <div className="flex items-center justify-between">
            <StatusBadge tone={toneForJob(job.status)}>{job.status}</StatusBadge>
            <span className="text-xs text-muted-foreground">{fmtDate(job.scheduledFor)} · {fmtTime(job.scheduledFor)}</span>
          </div>
          <div className="grid grid-cols-5 gap-1.5">
            {JOB_STATUSES.map((s) => {
              const permKey = s === "Completed" ? "job.complete" : "job.schedule";
              return (
                <PermissionButton
                  key={s}
                  permission={permKey}
                  entityType="job"
                  entityId={id}
                  approvalReason={`Set job "${job.title}" to ${s}`}
                  onAction={() => setStatus(s)}
                  className={`text-[10px] font-medium py-1.5 rounded-lg border transition ${
                    job.status === s ? "gradient-primary text-primary-foreground border-transparent" : "bg-secondary border-border text-muted-foreground"
                  }`}
                >
                  {s.split(" ")[0]}
                </PermissionButton>
              );
            })}
          </div>
        </div>

        {c && (
          <div className="surface rounded-2xl p-4 border border-border shadow-card">
            <p className="font-semibold">{c.name}</p>
            <p className="text-xs text-muted-foreground mt-0.5 inline-flex items-center gap-1"><MapPin className="h-3 w-3" />{c.address}</p>
            <div className="grid grid-cols-2 gap-2 mt-3">
              <a href={`tel:${c.phone}`} className="inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-secondary border border-border text-sm font-medium"><Phone className="h-4 w-4" />Call</a>
              <a href={`sms:${c.phone}`} className="inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-secondary border border-border text-sm font-medium"><MessageSquare className="h-4 w-4" />Message</a>
            </div>
          </div>
        )}

        <div className="surface rounded-2xl p-4 border border-border shadow-card">
          <div className="flex items-center justify-between">
            <p className="text-xs uppercase tracking-wider text-muted-foreground">Deposit</p>
            <button onClick={addDeposit} className="text-xs font-semibold text-primary">Record payment</button>
          </div>
          <div className="mt-2 flex items-end justify-between">
            <div>
              <p className="text-2xl font-semibold">{fmtMoney(job.depositReceived)}</p>
              <p className="text-xs text-muted-foreground">of {fmtMoney(job.depositRequired)} required</p>
            </div>
            {depositOutstanding > 0 ? (
              <StatusBadge tone="warning">{fmtMoney(depositOutstanding)} due</StatusBadge>
            ) : job.depositRequired > 0 ? (
              <StatusBadge tone="success">Paid</StatusBadge>
            ) : null}
          </div>
          <div className="h-1.5 mt-3 rounded-full bg-secondary overflow-hidden">
            <div className="h-full gradient-primary" style={{ width: `${job.depositRequired === 0 ? 0 : Math.min(100, (job.depositReceived / job.depositRequired) * 100)}%` }} />
          </div>
        </div>

        <PhotoGroup
          title="Before"
          photos={before}
          onAdd={() => fileBefore.current?.click()}
          onRemove={removePhoto}
        />
        <input ref={fileBefore} type="file" accept="image/*" capture="environment" hidden onChange={handlePhoto("before")} />

        <PhotoGroup
          title="After"
          photos={after}
          onAdd={() => fileAfter.current?.click()}
          onRemove={removePhoto}
        />
        <input ref={fileAfter} type="file" accept="image/*" capture="environment" hidden onChange={handlePhoto("after")} />

        <button
          onClick={() => { if (confirm("Delete this job?")) { store.set((s) => ({ ...s, jobs: s.jobs.filter((j) => j.id !== id) })); recordEvent({ name: "job.deleted", pillar: "operations", cellKind: "job", cellId: id, payload: { title: job.title } }); router.navigate({ to: "/jobs" }); } }}
          className="w-full text-sm text-destructive py-3 inline-flex items-center justify-center gap-2"
        >
          <Trash2 className="h-4 w-4" /> Delete job
        </button>
      </div>
    </div>
  );
}

function PhotoGroup({ title, photos, onAdd, onRemove }: { title: string; photos: any[]; onAdd: () => void; onRemove: (id: string) => void }) {
  return (
    <div className="surface rounded-2xl p-4 border border-border shadow-card">
      <div className="flex items-center justify-between mb-3">
        <p className="text-xs uppercase tracking-wider text-muted-foreground">{title} photos</p>
        <PermissionButton permission="job.upload_photo" entityType="job" onAction={onAdd} className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
          <Camera className="h-4 w-4" /> Add
        </PermissionButton>
      </div>
      {photos.length === 0 ? (
        <PermissionButton permission="job.upload_photo" entityType="job" onAction={onAdd} className="w-full aspect-[4/3] grid place-items-center rounded-xl border border-dashed border-border text-muted-foreground text-sm">
          <span className="flex flex-col items-center gap-2"><Camera className="h-6 w-6" />Tap to capture</span>
        </PermissionButton>
      ) : (
        <div className="grid grid-cols-3 gap-2">
          {photos.map((p) => (
            <div key={p.id} className="relative aspect-square rounded-xl overflow-hidden bg-secondary">
              <img src={p.dataUrl} className="w-full h-full object-cover" alt={title} />
              <button onClick={() => onRemove(p.id)} className="absolute top-1 right-1 grid place-items-center h-6 w-6 rounded-full bg-black/60 text-white">
                <Trash2 className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
