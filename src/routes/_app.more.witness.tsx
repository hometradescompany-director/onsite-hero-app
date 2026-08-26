// Witness Console — the reference offline recorder.
//
// This route is a CONSUMER of the Witness package. Every protocol, hashing,
// signing and storage concern lives in `@/witness`; this file only handles
// browser capture, layout and download. Delete it and Witness still works.
import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Camera, Download, Fingerprint, Loader2, MapPin, ShieldCheck, TriangleAlert, Trash2, WifiOff, Plus,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/PageHeader";
import { HtcCard, MetricCard, SectionHeader } from "@/components/htc";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { registerAppServiceWorker } from "@/lib/pwa";
import {
  Recorder,
  IndexedDbStore,
  MemoryStore,
  absent,
  witness,
  type GeoFix,
  type LedgerEntry,
  type OriginalArtifact,
  type VerificationReport,
} from "@/witness";

export const Route = createFileRoute("/_app/more/witness")({
  component: WitnessConsole,
  head: () => ({
    meta: [
      { title: "Witness — tamper-evident field observations" },
      {
        name: "description",
        content:
          "Offline-first field recorder: originals stay immutable, every derivative is separately provenanced, absence is typed, and the whole log is a signed hash chain.",
      },
      { property: "og:title", content: "Witness — tamper-evident field observations" },
      {
        property: "og:description",
        content: "Record what you actually saw, offline, in a form that can later be shown to be unaltered.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

const CAPS = witness.capabilities();

function shortHash(value: string | null): string {
  return value ? `${value.slice(0, 10)}…` : "—";
}

function WitnessConsole() {
  const [recorder, setRecorder] = useState<Recorder | null>(null);
  const [storeKind, setStoreKind] = useState<string>("opening");
  const [entries, setEntries] = useState<readonly LedgerEntry[]>([]);
  const [report, setReport] = useState<VerificationReport | null>(null);
  const [pending, setPending] = useState<OriginalArtifact[]>([]);
  const [subject, setSubject] = useState("");
  const [note, setNote] = useState("");
  const [fix, setFix] = useState<GeoFix | null>(null);
  const [busy, setBusy] = useState(false);
  const [online, setOnline] = useState(true);
  const [swState, setSwState] = useState("checking");
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let live = true;
    (async () => {
      let opened: Recorder;
      try {
        opened = await Recorder.open(new IndexedDbStore(), "witness-console");
        if (live) setStoreKind("IndexedDB (offline-resident)");
      } catch {
        opened = await Recorder.open(new MemoryStore(), "witness-console");
        if (live) setStoreKind("in-memory (this session only)");
      }
      if (!live) return;
      setRecorder(opened);
      setEntries(await opened.entries());
      setReport(await opened.verify());
    })();
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    const sync = () => setOnline(navigator.onLine);
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    registerAppServiceWorker().then((o) => setSwState(o.registered ? "installed" : `not installed · ${o.reason}`));
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);

  const refresh = useCallback(async (r: Recorder) => {
    setEntries(await r.entries());
    setReport(await r.verify());
  }, []);

  const onFiles = useCallback(
    async (files: FileList | null) => {
      if (!recorder || !files?.length) return;
      setBusy(true);
      try {
        const captured: OriginalArtifact[] = [];
        for (const file of Array.from(files)) {
          const bytes = new Uint8Array(await file.arrayBuffer());
          captured.push(
            await recorder.capture({
              kind: file.type.startsWith("audio") ? "audio" : file.type.startsWith("video") ? "video" : "photo",
              mimeType: file.type || "application/octet-stream",
              bytes,
              capturedAt: new Date(file.lastModified || Date.now()).toISOString(),
            }),
          );
        }
        setPending((p) => [...p, ...captured]);
        toast.success(`${captured.length} original${captured.length > 1 ? "s" : ""} hashed and sealed`);
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Capture refused");
      } finally {
        setBusy(false);
        if (fileRef.current) fileRef.current.value = "";
      }
    },
    [recorder],
  );

  const takeFix = useCallback(() => {
    if (!("geolocation" in navigator)) {
      toast.error("This device reports no geolocation capability — the absence will be typed on the entry.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        setFix({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracyMetres: pos.coords.accuracy,
          fixedAt: new Date(pos.timestamp).toISOString(),
        }),
      (err) => toast.error(`No fix: ${err.message}. The entry will record NOT_LOCATED with this reason.`),
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  }, []);

  const record = useCallback(async () => {
    if (!recorder) return;
    setBusy(true);
    try {
      await recorder.recordObservation({
        ...(subject ? { subject } : {}),
        ...(note ? { note } : {}),
        ...(fix
          ? { location: fix }
          : {
              locationAbsence: absent(
                "NOT_LOCATED",
                "No position fix was taken for this observation.",
                new Date().toISOString(),
              ),
            }),
        artifacts: pending,
      });
      setSubject("");
      setNote("");
      setPending([]);
      setFix(null);
      await refresh(recorder);
      toast.success("Observation sealed into the chain");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Entry refused");
    } finally {
      setBusy(false);
    }
  }, [recorder, subject, note, fix, pending, refresh]);

  const exportBundle = useCallback(async () => {
    if (!recorder) return;
    const bundle = await recorder.exportBundle();
    const url = URL.createObjectURL(new Blob([JSON.stringify(bundle, null, 2)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `witness-bundle-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [recorder]);

  const signing = recorder?.signingStatus;

  return (
    <div className="space-y-6 pb-24">
      <PageHeader
        title="Witness"
        subtitle="Tamper-evident field observations. Originals are immutable, derivatives are separately provenanced, and absence is typed rather than silent."
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard label="Chain entries" value={String(entries.length)} icon={Fingerprint} />
        <MetricCard label="Head hash" value={shortHash(report?.headHash ?? null)} icon={ShieldCheck} />
        <MetricCard label="Network" value={online ? "online" : "offline — still recording"} icon={WifiOff} />
        <MetricCard label="Offline shell" value={swState} icon={Download} />
      </div>

      <HtcCard className="p-4">
        <SectionHeader title="Device identity" />
        <p className="px-1 -mt-1 mb-2 text-xs text-muted-foreground">Entries are attributable to a device key, not merely internally consistent.</p>
        <div className="mt-3 grid gap-2 text-xs text-muted-foreground sm:grid-cols-2">
          <p><span className="text-foreground">Device</span> · {recorder?.device.deviceId ?? "opening…"}</p>
          <p><span className="text-foreground">Suite</span> · {CAPS.signatureSuite} over {CAPS.digestSuite}</p>
          <p><span className="text-foreground">Store</span> · {storeKind}</p>
          <p>
            <span className="text-foreground">Signing</span> ·{" "}
            {signing ? (signing.absent ? `${signing.type} — ${signing.reason}` : signing.value) : "—"}
          </p>
        </div>
      </HtcCard>

      <HtcCard className="p-4">
        <SectionHeader title="Record an observation" />
        <p className="px-1 -mt-1 mb-2 text-xs text-muted-foreground">Capture first, describe second. Nothing leaves this device.</p>
        <div className="mt-4 space-y-3">
          <div>
            <Label htmlFor="witness-subject">Subject</Label>
            <Input id="witness-subject" value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Roof cavity, north end" />
          </div>
          <div>
            <Label htmlFor="witness-note">Note</Label>
            <Textarea id="witness-note" value={note} onChange={(e) => setNote(e.target.value)} rows={3} placeholder="What you actually observed." />
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/*,audio/*,video/*"
            capture="environment"
            multiple
            className="hidden"
            onChange={(e) => onFiles(e.target.files)}
          />
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="secondary" onClick={() => fileRef.current?.click()} disabled={busy || !recorder}>
              <Camera className="mr-2 h-4 w-4" /> Capture media
            </Button>
            <Button type="button" variant="secondary" onClick={takeFix} disabled={busy}>
              <MapPin className="mr-2 h-4 w-4" /> {fix ? `${fix.latitude.toFixed(5)}, ${fix.longitude.toFixed(5)}` : "Take position fix"}
            </Button>
            <Button type="button" onClick={record} disabled={busy || !recorder}>
              {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />} Seal entry
            </Button>
          </div>
          {pending.length > 0 && (
            <div className="space-y-1 rounded-lg border border-border/60 p-3 text-xs">
              <p className="text-foreground">{pending.length} original(s) hashed, awaiting this entry</p>
              {pending.map((a) => (
                <p key={a.artifactId} className="font-mono text-muted-foreground">
                  {a.kind} · {a.byteLength} B · {shortHash(a.contentHash)}
                </p>
              ))}
            </div>
          )}
        </div>
      </HtcCard>

      <HtcCard className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <SectionHeader title="Chain" />
        <p className="px-1 -mt-1 mb-2 text-xs text-muted-foreground">Append-only. Any edit, deletion or reordering breaks a link.</p>
          <div className="flex gap-2">
            <Button size="sm" variant="secondary" onClick={() => recorder && refresh(recorder)} disabled={!recorder}>
              <ShieldCheck className="mr-2 h-4 w-4" /> Verify
            </Button>
            <Button size="sm" variant="secondary" onClick={exportBundle} disabled={!recorder || entries.length === 0}>
              <Download className="mr-2 h-4 w-4" /> Export bundle
            </Button>
          </div>
        </div>

        {report && (
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
            <Badge variant={report.intact ? "secondary" : "destructive"}>
              {report.intact ? "Intact" : "Broken"}
            </Badge>
            <span className="text-muted-foreground">
              {report.signaturesChecked} signature(s) checked · verified {report.verifiedAt}
            </span>
          </div>
        )}
        {report?.findings.map((f) => (
          <p key={`${f.code}-${f.entryId}`} className="mt-2 flex items-start gap-2 text-xs text-destructive">
            <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" /> <span>{f.code} · seq {f.sequence} · {f.message}</span>
          </p>
        ))}

        <div className="mt-4 space-y-2">
          {entries.length === 0 && <p className="text-sm text-muted-foreground">No entries yet on this device.</p>}
          {[...entries].reverse().map((entry) => (
            <div key={entry.entryId} className="rounded-lg border border-border/60 p-3 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline">{entry.type}</Badge>
                <span className="font-mono text-muted-foreground">#{entry.sequence} · {shortHash(entry.entryHash)}</span>
                <span className="text-muted-foreground">{entry.recordedAt}</span>
                {entry.signature.absent && <Badge variant="destructive">unsigned · {entry.signature.type}</Badge>}
              </div>
              {entry.type === "OBSERVATION" && (
                <div className="mt-2 space-y-1 text-muted-foreground">
                  <p className="text-foreground">
                    {entry.observation.subject.absent ? `subject ${entry.observation.subject.type}` : entry.observation.subject.value}
                  </p>
                  {!entry.observation.note.absent && <p>{entry.observation.note.value}</p>}
                  <p>
                    {entry.observation.location.absent
                      ? `location ${entry.observation.location.type} — ${entry.observation.location.reason}`
                      : `${entry.observation.location.value.latitude.toFixed(5)}, ${entry.observation.location.value.longitude.toFixed(5)} ±${Math.round(entry.observation.location.value.accuracyMetres)}m`}
                  </p>
                  {entry.observation.artifacts.map((a) => (
                    <p key={a.artifactId} className="font-mono">
                      original · {a.kind} · {shortHash(a.contentHash)} · immutable
                    </p>
                  ))}
                </div>
              )}
              {entry.type === "DERIVATIVE" && (
                <p className="mt-2 font-mono text-muted-foreground">
                  {entry.derivative.transform} of {entry.derivative.parentArtifactId}
                </p>
              )}
              {entry.type === "ABSENCE_DECLARATION" && (
                <p className="mt-2 text-muted-foreground">
                  <Trash2 className="mr-1 inline h-3 w-3" />
                  {entry.absence.type} · {entry.targetKind} {entry.targetId} — {entry.absence.reason}
                </p>
              )}
            </div>
          ))}
        </div>
      </HtcCard>

      <HtcCard className="p-4">
        <SectionHeader title="What Witness does not claim" />
        <p className="px-1 -mt-1 mb-2 text-xs text-muted-foreground">Stated plainly, so the evidence is not over-read.</p>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-xs text-muted-foreground">
          <li>The chain proves internal consistency and device attribution. It does not prove to a third party <em>when</em> something happened.</li>
          <li>Trusted timestamping requires anchoring the chain head externally — deliberately out of scope for protocol {CAPS.protocolVersion}.</li>
          <li>A device key proves the device, not the person holding it.</li>
          <li>Absence types record what is known about missing data; they do not recover it.</li>
        </ul>
      </HtcCard>
    </div>
  );
}
