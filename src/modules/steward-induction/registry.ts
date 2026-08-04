// Steward Induction — registry contract.
import type { RegistryDefinition } from "@/modules/registry/types";

export const STEWARD_INDUCTION_REGISTRY: RegistryDefinition = {
  kind: "steward_induction",
  name: "Steward Induction",
  pillar: "steward",
  status: "live",
  description:
    "Threshold ritual and standing for users who demonstrate steward conduct. Standing is a badge of trust, not a permission role.",
  ownerModule: "steward-induction",
  eventPrefix: "steward.induction.",
  tableNames: [
    "steward_oath_versions",
    "steward_observation_kinds",
    "steward_observations",
    "steward_standing",
    "steward_thresholds",
  ],
  permissionKeys: [
    "steward.induction.view",
    "steward.induction.manage",
    "steward.induction.grant",
    "steward.induction.revoke",
  ],
  duties: {
    identity: "uuid pk on public.steward_standing + unique user_id",
    history: "system_events + steward_standing row lifecycle",
    provenance: "steward_observations + steward_oath_versions",
    relationships: ["belongs_to:user", "witnessed_by:inducted_by", "witnessed_by:revoked_by"],
    emits: [
      "steward.induction.candidate_suggested",
      "steward.induction.oath_acknowledged",
      "steward.induction.granted",
      "steward.induction.revoked",
    ],
    subscribes: ["system_events"],
    audit: "system_events + created_at/updated_at trigger",
  },
};
