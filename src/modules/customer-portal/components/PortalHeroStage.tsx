// Hero stage for the customer portal — full-bleed dark canvas with a stylised
// house silhouette until Google Street View is wired in. Overlays a welcome
// eyebrow + property address + ambient pulse rings for the Mission Control feel.
import { MapPin } from "lucide-react";

export function PortalHeroStage({
  firstName,
  addressLine,
  heroUrl,
  children,
}: {
  firstName: string;
  addressLine: string | null;
  heroUrl?: string | null;
  children?: React.ReactNode;
}) {
  return (
    <section className="relative rounded-3xl overflow-hidden border hairline shadow-card scanline">
      {/* Background layer */}
      <div className="absolute inset-0">
        {heroUrl ? (
          <img
            src={heroUrl}
            alt=""
            className="absolute inset-0 h-full w-full object-cover opacity-70"
          />
        ) : (
          <HouseSilhouette />
        )}
        {/* Dark blue overlay + vignette */}
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, oklch(0.14 0.02 258 / 40%) 0%, oklch(0.14 0.02 258 / 20%) 40%, oklch(0.12 0.02 258 / 85%) 100%)",
          }}
        />
        {/* Ambient signal pulse at ground level */}
        <div className="absolute left-1/2 bottom-6 -translate-x-1/2">
          <div className="relative h-20 w-56">
            <span className="absolute inset-0 rounded-full border border-[var(--primary)]/50 pulse-ring" />
            <span className="absolute inset-2 rounded-full border border-[var(--primary)]/30 pulse-ring" style={{ animationDelay: "0.8s" }} />
            <span className="absolute inset-5 rounded-full border border-[var(--primary)]/15 pulse-ring" style={{ animationDelay: "1.6s" }} />
          </div>
        </div>
      </div>

      {/* Foreground content */}
      <div className="relative min-h-[280px] p-5 flex flex-col">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Welcome back</p>
            <h1 className="text-2xl font-semibold tracking-tight mt-1">{firstName}</h1>
            {addressLine && (
              <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1 truncate">
                <MapPin className="h-3 w-3 shrink-0" /> <span className="truncate">{addressLine}</span>
              </p>
            )}
          </div>
          <span className="shrink-0 text-[10px] uppercase tracking-widest text-signal glass px-2 py-1 rounded-full inline-flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--primary)] pulse-ring" /> Live
          </span>
        </div>
        <div className="mt-auto">{children}</div>
      </div>
    </section>
  );
}

function HouseSilhouette() {
  return (
    <svg
      viewBox="0 0 400 260"
      className="absolute inset-0 h-full w-full"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="oklch(0.22 0.06 258)" />
          <stop offset="100%" stopColor="oklch(0.12 0.02 258)" />
        </linearGradient>
        <linearGradient id="house" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="oklch(0.32 0.03 258)" />
          <stop offset="100%" stopColor="oklch(0.16 0.02 258)" />
        </linearGradient>
      </defs>
      <rect width="400" height="260" fill="url(#sky)" />
      {/* stars */}
      {[[40,30],[90,50],[150,20],[230,45],[310,25],[360,55],[70,90],[300,80]].map(([x,y],i) => (
        <circle key={i} cx={x} cy={y} r={1} fill="oklch(0.85 0.05 235)" opacity={0.6} />
      ))}
      {/* house */}
      <path
        d="M60 200 L60 130 L200 60 L340 130 L340 200 Z"
        fill="url(#house)"
        stroke="oklch(0.5 0.05 235 / 45%)"
        strokeWidth="1"
      />
      {/* windows glow */}
      <rect x="110" y="150" width="30" height="30" fill="oklch(0.75 0.14 85 / 60%)" />
      <rect x="180" y="150" width="40" height="45" fill="oklch(0.75 0.14 85 / 70%)" />
      <rect x="260" y="150" width="30" height="30" fill="oklch(0.75 0.14 85 / 60%)" />
      {/* ground */}
      <rect x="0" y="200" width="400" height="60" fill="oklch(0.1 0.015 258)" />
    </svg>
  );
}
