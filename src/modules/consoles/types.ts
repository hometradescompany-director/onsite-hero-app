// Console layer — declarative types. No runtime behaviour in v0.1.
//
// A Domain is a governance boundary of the Operating System.
// A Console is the human projection of a Domain.
// A Module is mounted into a Console via a Mount descriptor.

// Registry kind is a plain string in the current framework (see
// `RegistryDefinition.kind` in `@/modules/registry/types`). Aliased here
// so future tightening to a union stays a one-line change.
type RegistryKind = string;

export type DomainId =
  | "operations"
  | "intelligence"
  | "communications"
  | "steward"
  | "strategy";

/** Presentation hint for a module mounted inside a Console. */
export type MountPresentation = "dock" | "panel" | "fullscreen" | "ambient";

/** The binding of a Module into a Console. Modules stay Domain-agnostic. */
export interface ConsoleModuleMount {
  /** Stable module id — matches the module folder under `src/modules/`. */
  moduleId: string;
  /** How the Console should present this module. */
  presentation: MountPresentation;
  /**
   * Optional default filters passed to the module at mount time.
   * The module may honour or ignore them; they are never enforced.
   */
  defaultFilters?: Record<string, string | number | boolean | null>;
  /** Optional display order within the Console dock. */
  order?: number;
}

/** A single Console — the human projection of a Domain. */
export interface ConsoleDefinition {
  id: string;
  domainId: DomainId;
  name: string;
  /** One-line purpose, human-facing. */
  purpose: string;
  /** Modules mounted into this Console. */
  mounts: ConsoleModuleMount[];
}

/** A Domain — persistent governance system of the OS. */
export interface DomainDefinition {
  id: DomainId;
  name: string;
  /** One-line description of the Domain's remit. */
  tagline: string;
  /**
   * Registries this Domain is the primary steward of. Other Domains may
   * subscribe to their events but must not treat them as owned.
   */
  ownedRegistries: RegistryKind[];
  /**
   * Event name patterns this Domain's Consoles surface by default.
   * Patterns are `<registry>.<verb>` with `*` wildcards, per Kernel §1.
   */
  subscribedEventPatterns: string[];
  /**
   * Specialist AI agent ids resident in this Domain. Agents may be
   * resident in multiple Domains; residency does not grant capability —
   * the permissions layer still governs every action.
   */
  residentSpecialistIds: string[];
  /** Default Console(s) surfaced when a human enters this Domain. */
  defaultConsoleId: string;
}

/** The manifest — Domains + Consoles as pure data. */
export interface ConsoleManifest {
  version: string;
  domains: DomainDefinition[];
  consoles: ConsoleDefinition[];
}
