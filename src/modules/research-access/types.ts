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

/** Atlas subtrees a researcher may open (spatial / system views). */
export const RESEARCHER_ATLAS_SUBTREES: string[] = ["/atlas", "/atlas/map", "/atlas/hub"];

export function isResearcherPath(path: string, atlas = false): boolean {
  const list = atlas ? RESEARCHER_ATLAS_SUBTREES : RESEARCHER_SUBTREES;
  return list.some((p) => path === p || path.startsWith(`${p}/`));
}
