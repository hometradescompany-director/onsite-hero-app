import { cn } from "@/lib/utils";
import type { Persona } from "@/modules/companions/registry/personas";

type PortraitFrameProps = {
  persona: Persona;
  className?: string;
  onSummon?: (persona: Persona) => void;
  plaque?: boolean;
  eager?: boolean;
};

/**
 * A companion portrait in the Atlas mission-control frame. Pure presentation.
 */
export function PortraitFrame({
  persona,
  className,
  onSummon,
  plaque = true,
  eager = false,
}: PortraitFrameProps) {
  return (
    <figure className={cn("group flex w-full flex-col items-center", className)}>
      <button
        type="button"
        onClick={() => onSummon?.(persona)}
        aria-label={`Summon ${persona.name}, ${persona.epithet}`}
        className="glass w-full overflow-hidden rounded-2xl border border-border/60 p-1 transition-transform duration-500 ease-out will-change-transform hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className="relative block overflow-hidden rounded-xl">
          {persona.portrait ? (
            <img
              src={persona.portrait}
              alt={`Portrait of ${persona.name}`}
              width={640}
              height={800}
              loading={eager ? "eager" : "lazy"}
              className="block aspect-[4/5] w-full object-cover brightness-[0.85] saturate-[0.95] transition-all duration-700 group-hover:brightness-100 group-hover:saturate-100"
            />
          ) : (
            // No bundled art yet: an honest sigil, never a hidden identity.
            <span
              role="img"
              aria-label={`Sigil for ${persona.name}`}
              className="flex aspect-[4/5] w-full items-center justify-center bg-[radial-gradient(60%_60%_at_50%_35%,hsl(var(--primary)/0.28),hsl(var(--muted)/0.35))]"
            >
              <span className="font-serif text-5xl font-semibold tracking-widest text-foreground/70">
                {persona.name.slice(0, 2).toUpperCase()}
              </span>
            </span>
          )}
          <span className="pointer-events-none absolute inset-0 bg-[radial-gradient(70%_50%_at_25%_10%,hsl(var(--primary)/0.18),transparent_70%)]" />
          <span className="pointer-events-none absolute inset-0 bg-gradient-to-t from-background/90 via-background/10 to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
          <span className="pointer-events-none absolute inset-x-0 bottom-0 translate-y-2 p-3 text-left text-[12px] italic leading-snug text-foreground opacity-0 transition-all duration-500 group-hover:translate-y-0 group-hover:opacity-100">
            &ldquo;{persona.hail}&rdquo;
          </span>
        </span>
      </button>

      {plaque ? (
        <figcaption className="mt-3 w-full rounded-xl border border-border/60 bg-muted/30 px-3 py-2 text-center">
          <span className="block text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">
            {persona.name}
          </span>
          <span className="mt-0.5 block text-[11px] italic text-muted-foreground">
            {persona.epithet} — {persona.domain}
          </span>
        </figcaption>
      ) : null}
    </figure>
  );
}
