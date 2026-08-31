// Atlas provenance intake — candidate capture time from filename only.
//
// A filename is a weak witness. It can suggest when a screenshot was taken; it
// cannot establish it. Drive's createdTime describes when a *copy* reached
// Drive and is never promoted here.

import type { CaptureTimeCandidate } from "./types";

/** Screenshot_20240131_142233_Chrome.jpg / Screenshot_20240131-142233.png */
const ANDROID = /(?:^|[^0-9])(\d{4})(\d{2})(\d{2})[_-](\d{2})(\d{2})(\d{2})(?:[^0-9]|$)/;

/**
 * Derive a *candidate* capture time. Returns null when the filename does not
 * establish one — an unknown is a typed absence, never a fallback to metadata.
 */
export function captureTimeCandidateFromFilename(name: string): CaptureTimeCandidate | null {
  if (!/screenshot/i.test(name)) return null;
  const m = ANDROID.exec(name);
  if (!m) return null;
  const [, y, mo, d, h, mi, s] = m as unknown as string[];
  const year = Number(y);
  const month = Number(mo);
  const day = Number(d);
  const hour = Number(h);
  const minute = Number(mi);
  const second = Number(s);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  if (hour > 23 || minute > 59 || second > 59) return null;
  if (year < 2000 || year > 2100) return null;
  // Reject impossible calendar days (e.g. 20240230) without inventing a date.
  const utc = Date.UTC(year, month - 1, day, hour, minute, second);
  const probe = new Date(utc);
  if (probe.getUTCMonth() !== month - 1 || probe.getUTCDate() !== day) return null;

  return {
    // No timezone is claimed: the device local offset is not established.
    value: `${y}-${mo}-${d}T${h}:${mi}:${s}`,
    basis: "filename",
    standing: "derived",
  };
}
