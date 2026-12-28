// Researcher Access — shared types.
// Researcher is a first-class, read-only actor in the existing Atlas
// identity/permission spine. It grants no write, no admin, no secrets.

export interface ResearcherInvitationRow {
  id: string;
  email: string;
  token: string;
  invited_by: string | null;
  invitee_name: string | null;
  institution: string | null;
  note: string | null;
  status: "pending" | "accepted" | "revoked" | "expired";
  expires_at: string;
  accepted_by: string | null;
  accepted_at: string | null;
  revoked_by: string | null;
  revoked_at: string | null;
  created_at: string;
}

/** Subtrees a researcher may open. Read-only surfaces only. */
export const RESEARCHER_SUBTREES: string[] = [
  "/more/software",
  "/more/registry",
  "/more/relationships",
  "/more/system-map",
  "/more/system-events",
  "/more/knowledge-graph",
  "/more/cosmos",
  "/more/epistemic-maturity",
  "/more/hubs",
  "/more/steward-research",
  "/more/intelligence",
  "/research",
];

/**
 * Atlas lenses a researcher may open, with everything under them. The Atlas
 * root is listed separately as an exact address: it must not open its
 * neighbours (Holons, Companions or any later lens), which stay staff-only
 * until they are named here on purpose.
 */
export const RESEARCHER_ATLAS_SUBTREES: string[] = ["/atlas/map", "/atlas/hub"];
export const RESEARCHER_ATLAS_EXACT: string[] = ["/atlas"];

/** The address without query, fragment or trailing slash. */
export function normaliseRoutePath(path: string): string {
  const bare = (path.split(/[?#]/)[0] ?? "").replace(/\/+$/, "");
  return bare === "" ? "/" : bare;
}

/** True when `path` is `root` itself or sits below it by whole segments. */
export function isWithinSubtree(path: string, root: string): boolean {
  const clean = normaliseRoutePath(path);
  // Encoded separators and dot segments never count as a match.
  if (/%2f|%5c|\\|\/\.\.?(\/|$)|\/\//i.test(clean)) return false;
  return clean === root || clean.startsWith(`${root}/`);
}

export function isResearcherPath(path: string, atlas = false): boolean {
  if (!atlas) return RESEARCHER_SUBTREES.some((p) => isWithinSubtree(path, p));
  const clean = normaliseRoutePath(path);
  if (RESEARCHER_ATLAS_EXACT.includes(clean)) return true;
  return RESEARCHER_ATLAS_SUBTREES.some((p) => isWithinSubtree(path, p));
}
