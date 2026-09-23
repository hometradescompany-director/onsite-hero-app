import {
  HUMAN_AGENCY_BOUNDARY_CONTRACT,
  HUMAN_AGENCY_EVIDENCE_CONTRACT,
  type AuthorityBoundary,
} from "@/contracts/product-federation/v0";

/**
 * Default federation boundary: connection is a channel, never an authority grant.
 * Shared by every declaration so the invariant cannot drift between products.
 */
export const DEFAULT_FEDERATION_AUTHORITY: AuthorityBoundary = {
  grantsAuthority: false,
  humanAgency: {
    contract: HUMAN_AGENCY_BOUNDARY_CONTRACT,
    evidenceContract: HUMAN_AGENCY_EVIDENCE_CONTRACT,
    requiresPersonalDataControl: true,
    requiresPortableExit: true,
    requiresProviderChoice: true,
    observedBehaviorGrantsAuthority: false,
    requiresCognitiveLiberty: true,
    requiresPurposeBoundPersonalization: true,
  },
  atlasMayNot: [
    "model the product's domain",
    "hand out a database handle, service role or table name",
    "override the product's release decisions",
    "condition federation on surrendering a principal's control of personal data",
    "make continuity non-portable as a condition of connection",
    "treat observed behaviour or engagement as present-tense consent or authority",
    "treat imagination, dreams, fantasy, intrusive thought or neural-interface cognition as present intent, guilt or authority",
  ],
  productMayNot: [
    "read Atlas registries beyond its declared narrow scopes",
    "treat a connection as a permission grant",
    "trap a principal's identity or continuity behind the product's continued availability",
    "turn Atlas event or provenance feeds into undeclared attention-maximisation profiles",
    "turn cognitive or neural-interface data into punitive, disclosure or intent authority without a separate fresh authority path",
  ],
};
