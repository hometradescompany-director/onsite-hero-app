import type { EnquiryCandidate, Lane } from "../email-intake/policy";

/** Filter only the already-authorised page, never provider scope or saved selection. */
export function filterMailCandidates<T extends Pick<EnquiryCandidate, "subject" | "fromName" | "fromEmail" | "lane">>(
  rows: readonly T[],
  query: string,
  lane: Lane | "all",
): T[] {
  const term = query.trim().toLowerCase();
  return rows.filter(
    (row) =>
      (lane === "all" || row.lane === lane) &&
      (!term || [row.subject, row.fromName, row.fromEmail].some((value) => value.toLowerCase().includes(term))),
  );
}
