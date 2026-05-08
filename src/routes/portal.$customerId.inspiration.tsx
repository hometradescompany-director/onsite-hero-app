import { createFileRoute } from "@tanstack/react-router";
import { useStore, store, uid, fmtDate } from "@/lib/store";
import { useState } from "react";
import { Sparkles, Upload } from "lucide-react";

export const Route = createFileRoute("/portal/$customerId/inspiration")({ component: PortalInspiration });

const IDEAS: Record<string, string[]> = {
  "Living room": [
    "Battened timber feature wall behind sofa (Tasmanian oak, 30mm)",
    "Acoustic slat panel in dark walnut for warmth",
    "Limewash accent wall in Porter's 'Cinnamon Stone'",
    "Floor-to-ceiling stone cladding around fireplace",
  ],
  "Bedroom": [
    "Upholstered linen headboard wall with brass picture lights",
    "Half-height VJ panelling painted Dulux 'Whisper White'",
    "Microcement feature wall in warm clay tone",
  ],
  "Outdoor": [
    "Spotted gum pergola with Tuscan-blade screening",
    "Charred timber (shou sugi ban) cladding to side fence",
    "Vertical garden with integrated drip irrigation",
    "Travertine pavers + wraparound bench seating",
  ],
  "Bathroom": [
    "Fluted tile feature wall behind vanity",
    "Tadelakt finish in earthy terracotta",
    "Arched niche with brass tapware",
  ],
  "Kitchen": [
    "Reeded oak island front with stone waterfall",
    "Zellige tile splashback in soft sage",
    "Integrated handle cabinetry in warm putty",
  ],
};

function PortalInspiration() {
  const { customerId } = Route.useParams();
  const requests = useStore((s) => s.inspirations.filter((i) => i.customerId === customerId).sort((a, b) => b.createdAt - a.createdAt));
  const [area, setArea] = useState("Living room");
  const [notes, setNotes] = useState("");
  const [imageDataUrl, setImageDataUrl] = useState<string | undefined>();

  const onFile = (f?: File) => {
    if (!f) return;
    const r = new FileReader();
    r.onload = () => setImageDataUrl(String(r.result));
    r.readAsDataURL(f);
  };

  const submit = () => {
    const pool = IDEAS[area] ?? [];
    const suggestions = [...pool].sort(() => Math.random() - 0.5).slice(0, 3);
    store.set((s) => ({
      ...s,
      inspirations: [{ id: uid(), customerId, area, notes, imageDataUrl, suggestions, createdAt: Date.now() }, ...s.inspirations],
    }));
    setNotes("");
    setImageDataUrl(undefined);
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold flex items-center gap-2"><Sparkles className="h-4 w-4 text-[var(--primary)]" /> Design ideas</h2>
        <p className="text-xs text-muted-foreground">Upload a photo, pick an area, get instant inspiration.</p>
      </div>

      <div className="rounded-2xl bg-[var(--surface)] border border-border shadow-card p-4 space-y-3">
        <div>
          <label className="text-[11px] uppercase tracking-wider text-muted-foreground">Area</label>
          <select value={area} onChange={(e) => setArea(e.target.value)} className="mt-1 w-full bg-[var(--input)] border border-border rounded-xl px-3 py-2.5 text-sm">
            {Object.keys(IDEAS).map((a) => <option key={a}>{a}</option>)}
          </select>
        </div>
        <div>
          <label className="text-[11px] uppercase tracking-wider text-muted-foreground">Notes (style, colours, budget)</label>
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} placeholder="e.g. warm coastal, under $4k, prefer timber tones" className="mt-1 w-full bg-[var(--input)] border border-border rounded-xl px-3 py-2.5 text-sm" />
        </div>
        <label className="flex items-center justify-center gap-2 py-3 rounded-xl border border-dashed border-border text-xs text-muted-foreground cursor-pointer hover:bg-[var(--accent)]">
          <Upload className="h-4 w-4" />
          {imageDataUrl ? "Photo attached — tap to replace" : "Add a photo of the space"}
          <input type="file" accept="image/*" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
        </label>
        {imageDataUrl && <img src={imageDataUrl} alt="" className="w-full max-h-48 object-cover rounded-xl border border-border" />}
        <button onClick={submit} className="w-full py-3 rounded-xl gradient-primary text-primary-foreground text-sm font-semibold shadow-glow">
          Get suggestions
        </button>
      </div>

      {requests.map((r) => (
        <article key={r.id} className="rounded-2xl bg-[var(--surface)] border border-border shadow-card p-4 space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground">{r.area}</p>
            <p className="text-[11px] text-muted-foreground">{fmtDate(r.createdAt)}</p>
          </div>
          {r.imageDataUrl && <img src={r.imageDataUrl} alt="" className="w-full max-h-44 object-cover rounded-xl" />}
          {r.notes && <p className="text-xs text-muted-foreground italic">"{r.notes}"</p>}
          <ul className="space-y-1.5 pt-1">
            {r.suggestions.map((s, i) => (
              <li key={i} className="flex gap-2 text-sm">
                <span className="text-[var(--primary)] font-bold">{i + 1}.</span>
                <span>{s}</span>
              </li>
            ))}
          </ul>
          <p className="text-[11px] text-muted-foreground pt-1">Like one? <a href="../messages" className="underline">Message us</a> to get a quote.</p>
        </article>
      ))}
    </div>
  );
}
