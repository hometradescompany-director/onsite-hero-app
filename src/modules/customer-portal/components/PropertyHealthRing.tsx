// Property Health ring — animated conic gauge, the flagship viz on Home.
// Score is a computed 0-100 derived from open jobs, overdue invoices, upcoming
// maintenance. The gauge label describes the state in plain English.
export function PropertyHealthRing({
  score,
  size = 148,
}: {
  score: number;
  size?: number;
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const label =
    clamped >= 85 ? "Excellent"
    : clamped >= 70 ? "Very good"
    : clamped >= 55 ? "Good"
    : clamped >= 40 ? "Fair"
    : "Needs attention";
  const hue =
    clamped >= 70 ? "oklch(0.86 0.2 140)"
    : clamped >= 45 ? "oklch(0.82 0.16 85)"
    : "oklch(0.7 0.22 25)";

  const stroke = 10;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const dash = (clamped / 100) * c;

  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2} cy={size / 2} r={r}
          fill="none"
          stroke="color-mix(in oklab, var(--border) 55%, transparent)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2} cy={size / 2} r={r}
          fill="none"
          stroke={hue}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${dash} ${c - dash}`}
          style={{
            filter: `drop-shadow(0 0 8px ${hue})`,
            transition: "stroke-dasharray 900ms cubic-bezier(.2,.7,.2,1)",
          }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div>
          <div className="text-3xl font-bold tracking-tight tabular-nums">{clamped}<span className="text-sm text-muted-foreground">%</span></div>
          <div className="text-[10px] uppercase tracking-[0.18em] mt-0.5" style={{ color: hue }}>{label}</div>
        </div>
      </div>
    </div>
  );
}
