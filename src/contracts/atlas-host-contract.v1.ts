// AtlasHostContract/v1 — the optional boundary between Atlas and a guest system.
//
// FIRST GUEST: Alice Chess.
//
// Alice Chess is a standalone product. It must run with no Atlas present. This
// contract exists so that WHEN Atlas is present, the guest can borrow identity,
// storage and provenance instead of building its own — and so that Atlas never
// acquires authority over the guest's rules, state or product decisions.
//
// THE BOUNDARY, STATED PLAINLY
//
//   * Atlas hosts. It does not consume. The guest keeps its own repository, its
//     own release cycle and its own domain model.
//   * Atlas never learns the guest's domain. There is no `move`, no `board`, no
//     `piece` anywhere in this file, and there must never be — the moment Atlas
//     understands chess, Alice Chess has become an Atlas module.
//   * The guest never receives an Atlas database handle, a service role, or a
//     table name. It receives capability objects with narrow verbs.
//   * Everything crossing the boundary is pseudonymous. No PII, ever.
//
// Absent Atlas, a guest implements these same interfaces locally and behaves
// identically. That is the test of whether the boundary is real.

export const ATLAS_HOST_CONTRACT = "AtlasHostContract/v1" as const;

/** Opaque handle for a person. The guest never sees who this is. */
export interface HostPrincipal {
  /** Pseudonymous, stable per guest. Two guests get different values. */
  principalRef: string;
  /** Display handle the person chose for THIS guest. Never their real name. */
  displayHandle: string;
  /** True when Atlas has verified the principal; false for anonymous play. */
  verified: boolean;
}

export interface HostIdentityCapability {
  /** Current principal, or null when nobody is signed in. */
  current(): Promise<HostPrincipal | null>;
  /**
   * Ask Atlas to authenticate. Atlas owns the whole flow; the guest never sees
   * a credential, a token or an email address.
   */
  requestSignIn(): Promise<HostPrincipal | null>;
}

/**
 * Namespaced key/value storage. Deliberately not a database:
 * no query language, no joins, no schema — so Atlas cannot come to depend on
 * the internal shape of guest data, and the guest cannot reach anything else.
 */
export interface HostStorageCapability {
  /** All keys are implicitly scoped to (guestId, principalRef). */
  get<T>(key: string): Promise<T | null>;
  put<T>(key: string, value: T): Promise<void>;
  remove(key: string): Promise<void>;
  list(prefix: string): Promise<readonly string[]>;
}

/**
 * Provenance. The guest describes what happened in ITS OWN vocabulary; Atlas
 * stores the record without interpreting it. This is how Atlas can preserve a
 * guest's history without modelling the guest's domain.
 */
export interface HostProvenanceRecord {
  /** Guest-defined event name, e.g. "game.completed". Atlas does not parse it. */
  eventName: string;
  occurredAt: string;
  /** Opaque guest payload. Must contain no personal data. */
  detail: Readonly<Record<string, string | number | boolean | null>>;
  /** Guest's own confidence in the record. */
  standing: "observed" | "derived" | "asserted" | "unknown";
}

export interface HostProvenanceCapability {
  record(entry: HostProvenanceRecord): Promise<void>;
  /** Read back only what this guest wrote, for this principal. */
  history(prefix: string, limit: number): Promise<readonly HostProvenanceRecord[]>;
}

export interface AtlasHostContractV1 {
  readonly contract: typeof ATLAS_HOST_CONTRACT;
  /** Stable slug of the guest, e.g. "alice-chess". */
  readonly guestId: string;
  readonly identity: HostIdentityCapability;
  readonly storage: HostStorageCapability;
  readonly provenance: HostProvenanceCapability;
}

/**
 * What a guest calls at start-up. Returning `null` is a first-class outcome:
 * the guest then runs standalone with local storage and anonymous identity.
 */
export type AtlasHostResolver = () => AtlasHostContractV1 | null;

/**
 * Standalone fallback. Its existence is the proof that the guest does not
 * depend on Atlas — it is the same interface backed by memory only.
 */
export function createStandaloneHost(guestId: string): AtlasHostContractV1 {
  const store = new Map<string, unknown>();
  const log: HostProvenanceRecord[] = [];

  return {
    contract: ATLAS_HOST_CONTRACT,
    guestId,
    identity: {
      async current() {
        return { principalRef: `local:${guestId}`, displayHandle: "Guest", verified: false };
      },
      async requestSignIn() {
        // Nothing to sign in to. Honest null rather than a fake session.
        return null;
      },
    },
    storage: {
      async get<T>(key: string) {
        return (store.has(key) ? (store.get(key) as T) : null);
      },
      async put<T>(key: string, value: T) {
        store.set(key, value);
      },
      async remove(key: string) {
        store.delete(key);
      },
      async list(prefix: string) {
        return [...store.keys()].filter((k) => k.startsWith(prefix));
      },
    },
    provenance: {
      async record(entry: HostProvenanceRecord) {
        log.push(entry);
      },
      async history(prefix: string, limit: number) {
        return log.filter((e) => e.eventName.startsWith(prefix)).slice(-limit);
      },
    },
  };
}
