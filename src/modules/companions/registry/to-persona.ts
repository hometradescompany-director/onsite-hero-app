// Adapter: register row -> gallery persona.
//
// The register is the single source of truth for who hangs in the hall. Bundled
// portrait art is a presentation asset keyed by slug; identities without art
// (new cultures, primordials) fall back to a sigil rather than being hidden.

import { personas, type Persona } from "@/modules/companions/registry/personas";
import type { RegisteredEntity } from "@/modules/companions/registry/entities.functions";

const portraitBySlug: Record<string, string> = Object.fromEntries(
  personas.map((p) => [p.slug, p.portrait]),
);

/** True when bundled art exists for this portrait key. */
export function portraitFor(portraitKey: string): string {
  return portraitBySlug[portraitKey] ?? "";
}

export function toPersona(entity: RegisteredEntity): Persona {
  return {
    slug: entity.slug,
    name: entity.name,
    epithet: entity.epithet,
    domain: entity.domain,
    portrait: portraitFor(entity.portraitKey || entity.slug),
    hail: entity.hail,
    opening: entity.opening,
    systemPrompt: entity.systemPrompt,
  };
}
