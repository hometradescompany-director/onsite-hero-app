/**
 * atlas-authority/v1 — a narrow external authority-decision contract.
 *
 * This contract does not create a second permission system. Atlas Gateway
 * remains the caller capability gate; this packet answers one bounded question
 * about one opaque subject after that gate has admitted the request.
 */
export const ATLAS_AUTHORITY_CONTRACT = "atlas-authority/v1" as const;
export const SWARM_RESIDENCE_ENTER_ACTION = "swarm.residence.enter" as const;
export const AUTHORITY_SUBJECT_REF_PATTERN = /^[a-z0-9_:-]{8,128}$/;

export type AtlasAuthorityAction = typeof SWARM_RESIDENCE_ENTER_ACTION;

export class AtlasAuthorityContractError extends Error {
  readonly status: number;
  readonly field: string | undefined;
  readonly privacy: boolean;

  constructor(message: string, status = 400, field?: string, privacy = false) {
    super(message);
    this.name = "AtlasAuthorityContractError";
    this.status = status;
    this.field = field;
    this.privacy = privacy;
  }
}

export interface AtlasAuthorityRequest {
  contract: typeof ATLAS_AUTHORITY_CONTRACT;
  action: AtlasAuthorityAction;
  subject_ref: string;
}

export interface AtlasAuthorityDecision {
  contract: typeof ATLAS_AUTHORITY_CONTRACT;
  action: AtlasAuthorityAction;
  subject_ref: string;
  allowed: boolean;
  authority_ref: string;
  decided_at: string;
  reason: string;
  atlas_entity_id: string | null;
}

export function parseAtlasAuthorityRequest(body: unknown): AtlasAuthorityRequest {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new AtlasAuthorityContractError("A JSON object body is required");
  }
  const raw = body as Record<string, unknown>;

  if (raw["contract"] !== ATLAS_AUTHORITY_CONTRACT) {
    throw new AtlasAuthorityContractError(
      `contract must be "${ATLAS_AUTHORITY_CONTRACT}"`,
      409,
      "contract",
    );
  }
  if (raw["action"] !== SWARM_RESIDENCE_ENTER_ACTION) {
    throw new AtlasAuthorityContractError(
      `action must be "${SWARM_RESIDENCE_ENTER_ACTION}" in atlas-authority/v1`,
      400,
      "action",
    );
  }

  const subjectRef = raw["subject_ref"];
  if (typeof subjectRef !== "string" || !AUTHORITY_SUBJECT_REF_PATTERN.test(subjectRef)) {
    throw new AtlasAuthorityContractError(
      "subject_ref must be an opaque pseudonymous token (a-z, 0-9, _ : -, 8–128 chars)",
      422,
      "subject_ref",
      true,
    );
  }

  return {
    contract: ATLAS_AUTHORITY_CONTRACT,
    action: SWARM_RESIDENCE_ENTER_ACTION,
    subject_ref: subjectRef,
  };
}
