// Property Systems Map — the interactive "digital twin" of the customer's home.
// Renders a stylised house with tappable intelligence nodes anchored to key
// systems (roof, gutters, windows, electrical, plumbing, structure, landscape).
// When Street View is wired, the SVG background is replaced with the photo and
// the nodes remain positioned as percentage overlays.
import { useState } from "react";
import { Zap, Droplets, Home, Wind, Wrench, Trees, Layers } from "lucide-react";

type Health = "excellent" | "good" | "fair" | "attention";

type SystemNode = {
  id: string;
  label: string;
  icon: any;
  health: Health;
  note: string;
  x: number; // 0-100
  y: number;
};

const NODES: SystemNode[] = [
  { id: "roof",       label: "Roof",       icon: Home,     health: "good",       note: "Next inspection · Nov 2026", x: 50, y: 18 },
  { id: "gutters",    label: "Gutters",    icon: Layers,   health: "attention",  note: "Cleaning due in 6 weeks",    x: 22, y: 34 },
  { id: "electrical", label: "Electrical", icon: Zap,      health: "excellent",  note: "Certificate valid to 2028",  x: 78, y: 42 },
  { id: "plumbing",   label: "Plumbing",   icon: Droplets, health: "good",       note: "No active leaks detected",   x: 34, y: 60 },
  { id: "windows",    label: "Windows",    icon: Wind,     health: "good",       note: "12 units · seals healthy",   x: 66, y: 58 },
  { id: "structure",  label: "Structure",  icon: Wrench,   health: "excellent",  note: "Last inspected May 2026",    x: 50, y: 76 },
  { id: "landscape",  label: "Landscape",  icon: Trees,    health: "fair",       note: "Trim recommended · 3 areas", x: 14, y: 82 },
];

const HEALTH_TONE: Record<Health, { ring: string; dot: string; text: string; label: string }> = {
  excellent: { ring: "border-[var(--success)]/70", dot: "bg-[var(--success)]",     text: "text-[var(--success)]",     label: "Excellent" },
  good:      { ring: "border-[var(--primary)]/70", dot: "bg-[var(--primary)]",     text: "text-[var(--primary)]",     label: "Good" },
  fair:      { ring: "border-[var(--warning)]/70", dot: "bg-[var(--warning)]",     text: "text-[var(--warning)]",     label: "Fair" },
  attention: { ring: "border-[var(--destructive)]/70", dot: "bg-[var(--destructive)]", text: "text-[var(--destructive)]", label: "Attention" },
};

export function PropertySystemsMap({ heroUrl }: { heroUrl?: string | null }) {
  const [active, setActive] = useState<SystemNode>(NODES[0]);
  const tone = HEALTH_TONE[active.health];

  return (
    <div className="space-y-3">
      <div className="relative rounded-3xl overflow-hidden border hairline shadow-card aspect-[4/5] sm:aspect-[16/10]">
        {heroUrl ? (
          <img src={heroUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
        ) : (
          <TwinSilhouette />
        )}
        <div
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(120% 80% at 50% 100%, oklch(0.12 0.02 258 / 40%), oklch(0.14 0.02 258 / 85%) 90%)",
          }}
        />

        {/* Nodes */}
        {NODES.map((n) => {
          const t = HEALTH_TONE[n.health];
          const isActive = n.id === active.id;
          const Icon = n.icon;
          return (
            <button
              key={n.id}
              onClick={() => setActive(n)}
              className="absolute -translate-x-1/2 -translate-y-1/2 group"
              style={{ left: `${n.x}%`, top: `${n.y}%` }}
              aria-label={`${n.label} — ${t.label}`}
            >
              <span className={`relative grid place-items-center h-9 w-9 rounded-full glass-strong border ${t.ring} ${isActive ? "shadow-glow scale-110" : ""} transition-all`}>
                <Icon className={`h-4 w-4 ${t.text}`} />
                <span className={`absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full ${t.dot} pulse-ring`} />
              </span>
              {isActive && (
                <span className="absolute top-full left-1/2 -translate-x-1/2 mt-1.5 text-[10px] uppercase tracking-widest whitespace-nowrap glass px-2 py-0.5 rounded-full">
                  {n.label}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Detail card for selected system */}
      <div className="glass-strong rounded-2xl p-4 flex items-start gap-3">
        <span className={`h-10 w-10 rounded-xl grid place-items-center border ${tone.ring}`}>
          <active.icon className={`h-5 w-5 ${tone.text}`} />
        </span>
        <div className="flex-1 min-w-0">
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-sm font-semibold">{active.label}</p>
            <span className={`text-[10px] uppercase tracking-widest ${tone.text}`}>{tone.label}</span>
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">{active.note}</p>
        </div>
      </div>

      {/* System list — thumb-friendly grid */}
      <div className="grid grid-cols-2 gap-2">
        {NODES.map((n) => {
          const t = HEALTH_TONE[n.health];
          const isActive = n.id === active.id;
          const Icon = n.icon;
          return (
            <button
              key={n.id}
              onClick={() => setActive(n)}
              className={`flex items-center gap-2 p-3 rounded-xl border text-left transition-colors ${
                isActive ? "glass-strong border-[var(--primary)]/40" : "glass hairline"
              }`}
            >
              <span className={`h-7 w-7 rounded-lg grid place-items-center ${isActive ? tone.text : "text-muted-foreground"}`}>
                <Icon className="h-4 w-4" />
              </span>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold truncate">{n.label}</p>
                <p className={`text-[10px] ${t.text}`}>{t.label}</p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function TwinSilhouette() {
  return (
    <svg viewBox="0 0 400 500" className="absolute inset-0 h-full w-full" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="twin-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="oklch(0.24 0.07 258)" />
          <stop offset="100%" stopColor="oklch(0.12 0.02 258)" />
        </linearGradient>
        <linearGradient id="twin-house" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="oklch(0.36 0.03 258)" />
          <stop offset="100%" stopColor="oklch(0.17 0.02 258)" />
        </linearGradient>
      </defs>
      <rect width="400" height="500" fill="url(#twin-sky)" />
      {/* landscape line */}
      <path d="M0 420 Q100 400 200 415 T400 410 L400 500 L0 500 Z" fill="oklch(0.11 0.015 258)" />
      {/* main house body */}
      <path d="M60 420 L60 250 L200 130 L340 250 L340 420 Z" fill="url(#twin-house)" stroke="oklch(0.55 0.08 235 / 40%)" strokeWidth="1" />
      {/* roof line */}
      <path d="M60 250 L200 130 L340 250" fill="none" stroke="oklch(0.65 0.1 235 / 40%)" strokeWidth="1" />
      {/* door */}
      <rect x="180" y="330" width="40" height="90" fill="oklch(0.4 0.08 40 / 70%)" />
      {/* windows */}
      <rect x="100" y="290" width="50" height="55" fill="oklch(0.78 0.16 85 / 55%)" />
      <rect x="250" y="290" width="50" height="55" fill="oklch(0.78 0.16 85 / 55%)" />
      <rect x="90" y="370" width="30" height="30" fill="oklch(0.75 0.14 85 / 45%)" />
      <rect x="280" y="370" width="30" height="30" fill="oklch(0.75 0.14 85 / 45%)" />
    </svg>
  );
}
