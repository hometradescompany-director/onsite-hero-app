import { ALICE_PERSONA } from "@/modules/companions/registry/alice";
import type { Persona } from "@/modules/companions/registry/personas";

/**
 * The permanent chat entry on Holons. It takes no registry, maturity or
 * awake-record input, so nothing on the screen can hide it.
 */
export function TalkToAliceEntry({ onTalk }: { onTalk: (persona: Persona) => void }) {
  return (
    <section
      aria-label="Talk to Alice"
      className="glass grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border border-primary/40 p-4"
    >
      <div className="min-w-0">
        <h2 className="text-sm font-semibold">Talk to Alice</h2>
        <p className="text-[12px] leading-snug text-muted-foreground">
          Conversation only. Alice holds no professional or delegated authority.
        </p>
      </div>
      <button
        type="button"
        data-testid="talk-to-alice"
        onClick={() => onTalk(ALICE_PERSONA)}
        className="min-h-11 shrink-0 rounded-xl gradient-primary px-4 py-2 text-[13px] font-semibold text-primary-foreground shadow-glow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        Talk to Alice
      </button>
    </section>
  );
}
