// Campaign Identity Lens — a declarative projection, not a registry.
//
//   Owns:      nothing. No table, no storage, no event, no capability.
//   Knows:     how already-declared software identities and already-built
//              Cosmos bodies group under the Endless Technologies tree.
//   Emits:     nothing.
//   Maintains: references only. Every reference either resolves to an
//              existing record in this repository or is a typed absence.
//
// The tree below is steward-declared (Jarrod Cobb, 2026-09-14). Declaring a
// member here grants it no capability, no runtime authority and no truth
// ownership. Nothing is renamed, moved or absorbed: the canonical Software
// Hub, Product Federation Registry and Cosmos map remain the sources of truth
// and this lens points at them.

import { FEDERATION_REGISTRY } from "./federation";
import { k, u, type Field } from "./types";

export const CAMPAIGN_IDENTITY_LENS = "CampaignIdentityLens/v0" as const;

export type CampaignIdentityId =
  | "atlas-kernel"
  | "campaign.atlas"
  | "campaign.alice"
  | "campaign.a1a1";

/** Where a member's record actually lives, or why it does not exist yet. */
export type CampaignMemberRef =
  /** Resolves to a `softwareId` in the Product Federation Registry. */
  | { readonly kind: "software"; readonly softwareId: string }
  /** Resolves to a body id produced by `buildCosmos()`. */
  | { readonly kind: "cosmos"; readonly bodyId: string }
  /** Named in the tree, with no record in this repository. */
  | { readonly kind: "absent"; readonly absence: Field<string> };

export interface CampaignMember {
  readonly label: string;
  /** One line of what this member is, in the steward's own framing. */
  readonly blurb: string;
  readonly ref: CampaignMemberRef;
}

export interface CampaignIdentity {
  readonly lens: typeof CAMPAIGN_IDENTITY_LENS;
  readonly id: CampaignIdentityId;
  readonly label: string;
  /** "internal sovereign systems" or the outward character of the campaign. */
  readonly character: string;
  readonly blurb: string;
  readonly members: readonly CampaignMember[];
  /** Structurally pinned false: a lens is a view, never a grant. */
  readonly grantsAuthority: false;
}

/** The steward identity the tree hangs from. A role, not an ownership claim. */
export const CAMPAIGN_ROOT = {
  lens: CAMPAIGN_IDENTITY_LENS,
  label: "Endless Technologies",
  /**
   * Uses the existing identity ontology: steward = responsibility, and never
   * implies parentage or legal ownership of any identity below it.
   */
  ontologyRole: "steward" as const,
  note:
    "Steward of the Atlas Kernel and its outward campaign identities. Stewardship is responsibility, not ownership of the stewarded identities.",
  provenance: {
    source: "steward declaration (Jarrod Cobb, 2026-09-14)",
    confidence: "declared" as const,
  },
} as const;

const declared = (source: string) => ({ source, confidence: "declared" as const });

const software = (softwareId: string): CampaignMemberRef => ({ kind: "software", softwareId });
const cosmos = (bodyId: string): CampaignMemberRef => ({ kind: "cosmos", bodyId });
const absent = (question: string): CampaignMemberRef => ({
  kind: "absent",
  absence: u<string>("not-yet-declared", question),
});

export const CAMPAIGN_IDENTITIES: readonly CampaignIdentity[] = [
  {
    lens: CAMPAIGN_IDENTITY_LENS,
    id: "atlas-kernel",
    label: "Atlas Kernel",
    character: "internal sovereign systems",
    blurb:
      "The substrate every campaign identity stands on. Not a campaign, not outward-facing, and not for sale as a product.",
    members: [
      {
        label: "Atlas substrate",
        blurb: "Identity · Events · Relationships · Evidence · Stewardship.",
        ref: software("atlas"),
      },
      { label: "Diamond", blurb: "Bounded defensive security specialisation.", ref: software("diamond") },
      {
        label: "Software Hub",
        blurb: "Declared software ecosystem and the account-level federation topology.",
        ref: cosmos("domain:steward"),
      },
      {
        label: "Skills Foundry",
        blurb: "Skill authoring and diagnostics.",
        ref: absent("Which existing module is the canonical Skills Foundry record?"),
      },
      {
        label: "Federation machinery",
        blurb: "ProductFederationContract/v0, AtlasHostContract/v1, the gateway and the boundary contracts.",
        ref: cosmos("domain:intelligence"),
      },
    ],
    grantsAuthority: false,
  },
  {
    lens: CAMPAIGN_IDENTITY_LENS,
    id: "campaign.atlas",
    label: "ATLAS",
    character: "virtual production",
    blurb: "The outward identity carrying trade and property work.",
    members: [
      { label: "Home Trades Co", blurb: "The operating business surface.", ref: software("htc-hub") },
      { label: "Trade Hubs", blurb: "Per-trade operating surfaces.", ref: absent("Do Trade Hubs exist as a distinct software identity yet?") },
      { label: "Property Hubs", blurb: "Property as a living timeline.", ref: cosmos("domain:operations") },
      { label: "HomeFlow", blurb: "Customer-facing spatial design and renovation.", ref: software("homeflow") },
    ],
    grantsAuthority: false,
  },
  {
    lens: CAMPAIGN_IDENTITY_LENS,
    id: "campaign.alice",
    label: "ALICE",
    character: "virtual imagination",
    blurb: "The outward identity carrying narrative, media and imaginative work.",
    members: [
      {
        label: "World Weaver",
        blurb: "Media Forge — worldbuilding and render. Its own truth owner; Atlas holds only the evidence seam.",
        ref: software("world-weaver"),
      },
      {
        label: "Persistent world runtime",
        blurb: "Continuous world state across sessions.",
        ref: absent("No persistent world runtime is declared in this repository."),
      },
      {
        label: "Shenxia / genre experiences",
        blurb: "Genre-specific narrative experiences.",
        ref: absent("No Shenxia record exists in this repository."),
      },
      {
        label: "Funny Pages",
        blurb: "Lightweight published material.",
        ref: absent("Only mem/funny-pages notes exist; no software identity is declared."),
      },
      {
        label: "Media production",
        blurb: "Downstream media production workflows.",
        ref: software("reaction-canvas"),
      },
      {
        label: "Alice's Chess Companion",
        blurb: "Standalone learning product; first declared Atlas guest.",
        ref: software("alice-chess"),
      },
    ],
    grantsAuthority: false,
  },
  {
    lens: CAMPAIGN_IDENTITY_LENS,
    id: "campaign.a1a1",
    label: "A1-A1",
    character: "physical creation / R&D",
    blurb: "The outward identity carrying physical and embodied work. Declared; largely unbuilt.",
    members: [
      {
        label: "Wearable technologies",
        blurb: "HUD and wearable surfaces. Desktop/mobile HUD promoted; AR deferred.",
        ref: absent("Wearable hardware has no software identity; seed.wearable-hud-ar remains deferred."),
      },
      { label: "TradeMate", blurb: "Field companion device.", ref: absent("No TradeMate record exists in this repository.") },
      { label: "Mobility / Sephiroth", blurb: "Mobility programme.", ref: absent("No Sephiroth record exists in this repository.") },
      { label: "Embodied interfaces", blurb: "Physical interaction surfaces.", ref: absent("No embodied-interface record exists in this repository.") },
      { label: "Future physical seeds", blurb: "Named, deliberately unbuilt.", ref: absent("Deliberately unbuilt; deferred seeds are not authorisation to implement.") },
    ],
    grantsAuthority: false,
  },
];

export const CAMPAIGN_IDENTITY_INVARIANTS: readonly string[] = [
  "A campaign identity is a lens over existing records; it stores nothing.",
  "Every member reference resolves to an existing record or is a typed absence.",
  "Membership grants no capability, no runtime authority and no truth ownership.",
  "The Atlas Kernel is not a campaign identity and is never presented as outward-facing.",
  "Canonical Cosmos and the Product Federation Registry remain the sources of truth.",
];

export function getCampaignIdentity(id: CampaignIdentityId): CampaignIdentity | undefined {
  return CAMPAIGN_IDENTITIES.find((c) => c.id === id);
}

/** Which campaign identity a software id sits under, if declared. */
export function campaignForSoftware(softwareId: string): CampaignIdentity | undefined {
  return CAMPAIGN_IDENTITIES.find((c) =>
    c.members.some((m) => m.ref.kind === "software" && m.ref.softwareId === softwareId),
  );
}

export interface CampaignLensViolation {
  identity: CampaignIdentityId;
  member: string;
  problem: string;
}

/**
 * Validation is honest, not cosmetic: an unresolvable software reference is a
 * violation, because a lens must never invent an identity. Cosmos body ids are
 * validated by the overlay, which has the built map in hand.
 */
export function campaignLensViolations(): CampaignLensViolation[] {
  const out: CampaignLensViolation[] = [];
  const known = new Set(FEDERATION_REGISTRY.map((d) => d.softwareId));
  const seen = new Set<string>();
  for (const identity of CAMPAIGN_IDENTITIES) {
    for (const member of identity.members) {
      if (member.ref.kind === "software") {
        if (!known.has(member.ref.softwareId)) {
          out.push({
            identity: identity.id,
            member: member.label,
            problem: `software id "${member.ref.softwareId}" is not declared in the Product Federation Registry`,
          });
        }
        if (seen.has(member.ref.softwareId)) {
          out.push({
            identity: identity.id,
            member: member.label,
            problem: `software id "${member.ref.softwareId}" is claimed by more than one campaign identity`,
          });
        }
        seen.add(member.ref.softwareId);
      }
    }
  }
  return out;
}

/** Root provenance as a typed field, for surfaces that render provenance. */
export const CAMPAIGN_ROOT_PROVENANCE: Field<string> = k(
  CAMPAIGN_ROOT.note,
  declared(CAMPAIGN_ROOT.provenance.source),
);
