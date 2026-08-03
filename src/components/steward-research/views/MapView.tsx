// Map view — identities projected into space. Points are equirectangular
// within the bounding box of the placed identities, so a mission finds its own
// frame without needing a tile provider.
import { useMemo, useState } from "react";
import { MapPin } from "lucide-react";
import { BAND_STROKE, bandOf } from "./shared";

export interface MapPlace { identityId: string; lat: number; lng: number; place: string | null }
export interface MapIdentity { id: string; label: string }
export interface MapEdge { id: string; from_id: string; to_id: string; relation: string; strength: number | null }

const W = 720;
const H = 460;
const PAD = 48;

export function MapView({
  identities, places, relationships, onPlace, canPlace,
}: {
  identities: MapIdentity[];
  places: MapPlace[];
  relationships: MapEdge[];
  onPlace: (input: { identityId: string; lat: number; lng: number; place?: string }) => void;
  canPlace: boolean;
}) {
  const [identityId, setIdentityId] = useState("");
  const [lat, setLat] = useState("");
  const [lng, setLng] = useState("");
  const [label, setLabel] = useState("");

  const project = useMemo(() => {
    if (places.length === 0) return null;
    const lats = places.map((p) => p.lat);
    const lngs = places.map((p) => p.lng);
    const minLat = Math.min(...lats), maxLat = Math.max(...lats);
    const minLng = Math.min(...lngs), maxLng = Math.max(...lngs);
    const spanLat = Math.max(maxLat - minLat, 0.05);
    const spanLng = Math.max(maxLng - minLng, 0.05);
    return (p: { lat: number; lng: number }) => ({
      x: PAD + ((p.lng - minLng) / spanLng) * (W - PAD * 2),
      y: H - PAD - ((p.lat - minLat) / spanLat) * (H - PAD * 2),
    });
  }, [places]);

  const labelOf = useMemo(() => {
    const m = new Map<string, string>();
    for (const i of identities) m.set(i.id, i.label);
    return m;
  }, [identities]);

  const placeById = useMemo(() => {
    const m = new Map<string, MapPlace>();
    for (const p of places) m.set(p.identityId, p);
    return m;
  }, [places]);

  const inputCls = "w-full rounded-xl bg-background/60 border border-border px-3 py-2 text-sm outline-none focus:border-primary/60";

  return (
    <div className="space-y-3">
      {project ? (
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full rounded-2xl border border-border bg-background/40">
          <defs>
            <pattern id="research-grid" width="48" height="48" patternUnits="userSpaceOnUse">
              <path d="M 48 0 L 0 0 0 48" fill="none" className="stroke-border" strokeWidth="0.5" opacity="0.5" />
            </pattern>
          </defs>
          <rect width={W} height={H} fill="url(#research-grid)" />

          {relationships.map((e) => {
            const a = placeById.get(e.from_id);
            const b = placeById.get(e.to_id);
            if (!a || !b) return null;
            const pa = project(a); const pb = project(b);
            const strength = Number(e.strength ?? 0.5);
            return (
              <line
                key={e.id}
                x1={pa.x} y1={pa.y} x2={pb.x} y2={pb.y}
                stroke={BAND_STROKE[bandOf(strength)]}
                strokeWidth={1 + strength * 2}
                strokeOpacity={0.4}
                strokeDasharray="4 4"
              />
            );
          })}

          {places.map((p) => {
            const pt = project(p);
            return (
              <g key={p.identityId}>
                <circle cx={pt.x} cy={pt.y} r={16} className="fill-primary/10" />
                <circle cx={pt.x} cy={pt.y} r={5} className="fill-primary stroke-primary/60" strokeWidth={1} />
                <text x={pt.x} y={pt.y - 12} textAnchor="middle" className="fill-foreground" style={{ fontSize: 10, fontWeight: 600 }}>
                  {labelOf.get(p.identityId) ?? "Identity"}
                </text>
                <text x={pt.x} y={pt.y + 20} textAnchor="middle" className="fill-muted-foreground" style={{ fontSize: 9 }}>
                  {p.place ?? `${p.lat.toFixed(3)}, ${p.lng.toFixed(3)}`}
                </text>
              </g>
            );
          })}
        </svg>
      ) : (
        <div className="rounded-2xl border border-border bg-background/40 px-4 py-8 text-center">
          <MapPin className="mx-auto mb-2 h-5 w-5 text-muted-foreground" />
          <p className="text-xs text-muted-foreground">No identity carries a place yet. Give one coordinates to open the map.</p>
        </div>
      )}

      <div className="space-y-2 rounded-xl border border-border bg-background/40 p-3">
        <p className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Place an identity</p>
        <select className={inputCls} value={identityId} onChange={(e) => setIdentityId(e.target.value)}>
          <option value="">Identity…</option>
          {identities.map((i) => <option key={i.id} value={i.id}>{i.label}</option>)}
        </select>
        <div className="grid gap-2 sm:grid-cols-3">
          <input className={inputCls} placeholder="Latitude (-27.47)" value={lat} onChange={(e) => setLat(e.target.value)} />
          <input className={inputCls} placeholder="Longitude (153.02)" value={lng} onChange={(e) => setLng(e.target.value)} />
          <input className={inputCls} placeholder="Place name (optional)" value={label} onChange={(e) => setLabel(e.target.value)} />
        </div>
        <button
          className="rounded-xl border border-primary/30 bg-primary/15 px-3 py-2 text-xs font-semibold text-primary transition-colors hover:bg-primary/25 disabled:opacity-40"
          disabled={!canPlace || !identityId || !lat || !lng}
          onClick={() => {
            onPlace({ identityId, lat: Number(lat), lng: Number(lng), place: label || undefined });
            setLat(""); setLng(""); setLabel("");
          }}
        >
          <MapPin className="mr-1 inline h-3.5 w-3.5" /> Set place
        </button>
      </div>
    </div>
  );
}
