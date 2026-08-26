/** Witness Core — capability discovery for integrators. */

import { ABSENCE_TYPES } from "../protocol/absence";
import { ARTIFACT_KINDS, ENTRY_TYPES, type EngineCapabilities } from "../protocol/types";
import { DIGEST_SUITE, PROTOCOL_VERSION, RECORDER_VERSION, SIGNATURE_SUITE } from "../protocol/version";

export function capabilities(): EngineCapabilities {
  return {
    protocolVersion: PROTOCOL_VERSION,
    recorderVersion: RECORDER_VERSION,
    digestSuite: DIGEST_SUITE,
    signatureSuite: SIGNATURE_SUITE,
    entryTypes: ENTRY_TYPES,
    artifactKinds: ARTIFACT_KINDS,
    absenceTypes: ABSENCE_TYPES,
    offlineFirst: true,
    requiresNetwork: false,
    originalsImmutable: true,
  };
}
