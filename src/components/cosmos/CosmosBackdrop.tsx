import { useMemo } from "react";

interface StarPoint {
  x: number;
  y: number;
  r: number;
  opacity: number;
}

/**
 * Presentation-only backdrop for Cosmos.
 *
 * It has zero domain semantics: stars here are atmospheric pixels, not Atlas
 * bodies. Real system objects are still rendered by CosmosView above this
 * layer. Keeping the decorative field isolated prevents visual abundance from
 * becoming accidental data.
 */
export function CosmosBackdrop() {
  const stars = useMemo<StarPoint[]>(
    () =>
      Array.from({ length: 150 }, (_, index) => {
        // Deterministic pseudo-random spread. No runtime randomness means the
        // same system state produces the same visual frame for screenshots,
        // diffs and accessibility review.
        const a = (index * 73 + 19) % 997;
        const b = (index * 151 + 43) % 991;
        const c = (index * 47 + 7) % 97;
        return {
          x: -420 + (a / 997) * 1740,
          y: -420 + (b / 991) * 1740,
          r: 0.65 + (c / 97) * 1.8,
          opacity: 0.16 + ((index * 29) % 71) / 100,
        };
      }),
    [],
  );

  return (
    <g aria-hidden="true" pointerEvents="none">
      <defs>
        <radialGradient id="cosmos-space" cx="50%" cy="46%" r="72%">
          <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.10" />
          <stop offset="33%" stopColor="var(--background)" stopOpacity="0.96" />
          <stop offset="100%" stopColor="black" stopOpacity="1" />
        </radialGradient>
        <radialGradient id="cosmos-nebula-a">
          <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.22" />
          <stop offset="46%" stopColor="var(--primary)" stopOpacity="0.055" />
          <stop offset="100%" stopColor="var(--primary)" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="cosmos-nebula-b">
          <stop offset="0%" stopColor="var(--foreground)" stopOpacity="0.095" />
          <stop offset="100%" stopColor="var(--foreground)" stopOpacity="0" />
        </radialGradient>
        <filter id="cosmos-star-glow" x="-160%" y="-160%" width="420%" height="420%">
          <feGaussianBlur stdDeviation="5" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <filter id="cosmos-core-glow" x="-100%" y="-100%" width="300%" height="300%">
          <feGaussianBlur stdDeviation="22" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <linearGradient id="cosmos-horizon" x1="0%" y1="50%" x2="100%" y2="50%">
          <stop offset="0%" stopColor="var(--primary)" stopOpacity="0" />
          <stop offset="50%" stopColor="var(--primary)" stopOpacity="0.16" />
          <stop offset="100%" stopColor="var(--primary)" stopOpacity="0" />
        </linearGradient>
      </defs>

      <rect x="-900" y="-900" width="2700" height="2700" fill="url(#cosmos-space)" />

      <ellipse
        cx="245"
        cy="280"
        rx="430"
        ry="240"
        fill="url(#cosmos-nebula-a)"
        transform="rotate(-24 245 280)"
      />
      <ellipse
        cx="760"
        cy="610"
        rx="520"
        ry="250"
        fill="url(#cosmos-nebula-b)"
        transform="rotate(31 760 610)"
      />

      {stars.map((star, index) => (
        <circle
          key={index}
          cx={star.x}
          cy={star.y}
          r={star.r}
          fill="var(--foreground)"
          opacity={star.opacity}
        />
      ))}

      <g opacity="0.28">
        {[150, 260, 390, 540].map((radius) => (
          <ellipse
            key={radius}
            cx="450"
            cy="450"
            rx={radius}
            ry={radius * 0.72}
            fill="none"
            stroke="var(--primary)"
            strokeOpacity={radius === 150 ? 0.12 : 0.055}
            strokeWidth="0.8"
          />
        ))}
      </g>

      <rect x="-350" y="449.4" width="1600" height="1.2" fill="url(#cosmos-horizon)" />
    </g>
  );
}
