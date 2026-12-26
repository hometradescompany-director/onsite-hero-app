// Message envelope authority — pure binding between the canonical
// `atlas-message-envelope/v1` contract and Atlas identity, Gateway capability
// and receiving authority. Deny by default; no I/O.
//
// The contract (src/contracts/message-envelope) is promoted from canonical
// Atlas unchanged. Nothing here adds a field, a state or a refusal reason to
// it: this file only supplies the trusted `verify` callbacks the contract
// asks its owner for.
import type { MessageEnvelopeV1, MessageReceiptState } from "@/contracts/message-envelope/v1";
import type { MessageReceiptV1 } from "@/contracts/message-envelope/v1/receipts";
import type { GatewayCapabilityRow } from "../types";
import { matchCapability } from "./capability";

export const MESSAGE_SUBJECT_KIND = "message" as const;
export const MESSAGE_RECEIPT_SUBJECT_KIND = "message_receipt" as const;

/** Swarm Home Hub is the first canonical recipient surface. */
export const SWARM_HOME_HUB_SLUG = "swarm-home-hub" as const;
export const SWARM_HOME_HUB_RECIPIENT_REF = `gateway-client:${SWARM_HOME_HUB_SLUG}` as const;
/** Hero's companion surface is the second recipient and attests for itself. */
export const COMPANION_SURFACE_ATTESTER_REF = "atlas-surface:hero-companion" as const;

const COMPANION_SLUG = /^[a-z0-9][a-z0-9-]{0,63}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function atlasUserRef(userId: string): string {
  return `atlas-user:${userId.toLowerCase()}`;
}
export function gatewayClientRef(slug: string): string {
  return `gateway-client:${slug}`;
}
export function companionRef(slug: string): string {
  return `companion:${slug}`;
}

export type MessageRecipient =
  | { readonly surface: "swarm-home-hub"; readonly ref: string }
  | { readonly surface: "hero-companion"; readonly ref: string; readonly slug: string };

/**
 * Receiving authority is a code-fixed list of surfaces, never a caller-supplied
 * address. Anything else — including every external channel such as a phone
 * number or an email address — has no receiving authority and resolves to null.
 */
export function resolveMessageRecipient(recipientRef: string): MessageRecipient | null {
  if (recipientRef === SWARM_HOME_HUB_RECIPIENT_REF) {
    return { surface: "swarm-home-hub", ref: recipientRef };
  }
  if (recipientRef.startsWith("companion:")) {
    const slug = recipientRef.slice("companion:".length);
    if (COMPANION_SLUG.test(slug)) return { surface: "hero-companion", ref: recipientRef, slug };
  }
  return null;
}

/** Who the server has already authenticated. Never taken from the envelope. */
export type SenderIdentity =
  | {
      readonly kind: "atlas-user";
      readonly userId: string;
      /** True only after an explicit, error-free admin/owner check. */
      readonly isOperator: boolean;
    }
  | {
      readonly kind: "gateway-client";
      readonly slug: string;
      readonly capabilities: readonly GatewayCapabilityRow[];
    };

export function senderRef(identity: SenderIdentity): string | null {
  if (identity.kind === "atlas-user") {
    return UUID.test(identity.userId) ? atlasUserRef(identity.userId) : null;
  }
  return identity.slug ? gatewayClientRef(identity.slug) : null;
}

function scopeList(cap: GatewayCapabilityRow, key: string): readonly string[] | null {
  const value = (cap.scope as Record<string, unknown> | null)?.[key];
  if (!Array.isArray(value)) return null;
  return value.filter((item): item is string => typeof item === "string");
}

/**
 * A Gateway client may send only with an active `propose:message` grant whose
 * scope names the exact recipient and purpose. A grant without both lists
 * allows nothing: message scope is never implied.
 */
export function gatewayMessageGrantCovers(
  capabilities: readonly GatewayCapabilityRow[],
  recipientRef: string,
  purpose: MessageEnvelopeV1["purpose"],
  now = new Date(),
): boolean {
  const grant = matchCapability([...capabilities], "propose", MESSAGE_SUBJECT_KIND, now);
  if (!grant || grant.subject_kind !== MESSAGE_SUBJECT_KIND) return false;
  const recipients = scopeList(grant, "recipients");
  const purposes = scopeList(grant, "purposes");
  return !!recipients && !!purposes && recipients.includes(recipientRef) && purposes.includes(purpose);
}

export interface EnvelopeVerifierInput {
  readonly identity: SenderIdentity;
  /** The exact bytes the server authenticated (its own serialisation, or the authenticated request body). */
  readonly authenticatedRaw: string;
  /** True only when the named companion exists in the register right now. */
  readonly companionExists: (slug: string) => boolean;
  readonly now?: Date;
}

/**
 * The trusted verifier the contract's admission asks for. It authenticates the
 * exact bytes, binds the actor to the identity the server established, and
 * checks sending capability scoped to recipient and purpose plus the
 * recipient's receiving authority. Any doubt returns false.
 */
export function buildEnvelopeVerifier(
  input: EnvelopeVerifierInput,
): (raw: string, envelope: MessageEnvelopeV1) => boolean {
  return (raw, envelope) => {
    try {
      if (raw !== input.authenticatedRaw) return false;
      const actor = senderRef(input.identity);
      if (!actor || envelope.actorRef !== actor) return false;
      const recipient = resolveMessageRecipient(envelope.recipientRef);
      if (!recipient) return false;

      if (input.identity.kind === "gateway-client") {
        if (recipient.surface === "hero-companion" && !input.companionExists(recipient.slug)) return false;
        return gatewayMessageGrantCovers(
          input.identity.capabilities,
          envelope.recipientRef,
          envelope.purpose,
          input.now,
        );
      }

      if (recipient.surface === "hero-companion") {
        // A signed-in person speaks for themselves, to a companion that exists.
        return envelope.purpose === "message" && input.companionExists(recipient.slug);
      }
      // Sending to Swarm Home Hub follows the existing hand-off rule: admin or owner only.
      return input.identity.isOperator === true;
    } catch {
      return false;
    }
  };
}

/** Who the server has authenticated as the party attesting a receipt. */
export type AttesterIdentity =
  | {
      readonly kind: "gateway-client";
      readonly slug: string;
      readonly capabilities: readonly GatewayCapabilityRow[];
    }
  | { readonly kind: "companion-surface" };

/** States the companion surface can honestly attest. It holds no authority to act. */
export const COMPANION_ATTESTABLE_STATES: readonly MessageReceiptState[] = [
  "accepted",
  "delivered",
  "observed",
];

/**
 * State-specific attestation authority. A receipt is verified only when the
 * authenticated attester is the envelope's own recipient surface and is
 * allowed to attest that exact state. Holding one state grants no other.
 */
export function buildReceiptVerifier(
  attester: AttesterIdentity,
  now = new Date(),
): (receipt: MessageReceiptV1, envelope: MessageEnvelopeV1) => boolean {
  return (receipt, envelope) => {
    const recipient = resolveMessageRecipient(envelope.recipientRef);
    if (!recipient) return false;

    if (attester.kind === "companion-surface") {
      return (
        recipient.surface === "hero-companion" &&
        receipt.attesterRef === COMPANION_SURFACE_ATTESTER_REF &&
        COMPANION_ATTESTABLE_STATES.includes(receipt.state)
      );
    }

    const self = gatewayClientRef(attester.slug);
    if (recipient.surface !== "swarm-home-hub") return false;
    if (envelope.recipientRef !== self || receipt.attesterRef !== self) return false;
    const grant = matchCapability([...attester.capabilities], "observe", MESSAGE_RECEIPT_SUBJECT_KIND, now);
    if (!grant || grant.subject_kind !== MESSAGE_RECEIPT_SUBJECT_KIND) return false;
    const states = scopeList(grant, "states");
    return !!states && states.includes(receipt.state);
  };
}
