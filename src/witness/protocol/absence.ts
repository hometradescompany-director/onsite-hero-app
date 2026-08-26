/**
 * Witness — typed absence.
 *
 * A field record that shows only what succeeded has lost the information
 * required to explain itself. Nothing in Witness is silently null: every
 * missing value carries a reason, a time, and (where known) who observed
 * the absence.
 */

export const ABSENCE_TYPES = [
  "NEVER_EXISTED",
  "NOT_LOCATED",
  "DELIBERATELY_DELETED",
  "SUPERSEDED",
  "CORRUPTED",
  "REJECTED_BY_VALIDATION",
  "PROVENANCE_LOST",
  "STATUS_UNKNOWN",
] as const;

export type AbsenceType = (typeof ABSENCE_TYPES)[number];

export interface Absence {
  readonly absent: true;
  readonly type: AbsenceType;
  /** Human-readable reason. Required: an untyped absence is a silent one. */
  readonly reason: string;
  /** When the absence itself was observed, not when the value went missing. */
  readonly observedAt: string;
  readonly observedBy?: string;
}

export interface Presence<T> {
  readonly absent: false;
  readonly value: T;
}

/** Every optional field in Witness is one of these two shapes, never `undefined`. */
export type Known<T> = Presence<T> | Absence;

export function present<T>(value: T): Presence<T> {
  return { absent: false, value };
}

export function absent(
  type: AbsenceType,
  reason: string,
  observedAt: string,
  observedBy?: string,
): Absence {
  return { absent: true, type, reason, observedAt, ...(observedBy ? { observedBy } : {}) };
}

export function isAbsent<T>(value: Known<T>): value is Absence {
  return value.absent === true;
}

export function valueOr<T>(value: Known<T>, fallback: T): T {
  return value.absent ? fallback : value.value;
}

const HUMAN_ABSENCE: Record<AbsenceType, string> = {
  NEVER_EXISTED: "never existed",
  NOT_LOCATED: "cannot be located",
  DELIBERATELY_DELETED: "deliberately deleted",
  SUPERSEDED: "superseded by a later record",
  CORRUPTED: "corrupted",
  REJECTED_BY_VALIDATION: "rejected by validation",
  PROVENANCE_LOST: "provenance lost",
  STATUS_UNKNOWN: "status unknown",
};

export function describeAbsence(absence: Absence): string {
  return `${HUMAN_ABSENCE[absence.type]} — ${absence.reason}`;
}

export function isAbsenceType(value: unknown): value is AbsenceType {
  return typeof value === "string" && (ABSENCE_TYPES as readonly string[]).includes(value);
}
