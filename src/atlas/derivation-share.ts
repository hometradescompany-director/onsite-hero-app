// Atlas — shareable derivation links.
// A link is a projection, not a record: it carries the hub, the node and an
// encoded copy of the derivation snippet so a recipient opens the same panel
// state even before their client rebuilds the tree. Nothing is stored.
import { buildDerivationSnippet } from "@/atlas/projection-node-detail";
import type { DerivationSnippet } from "@/atlas/projection-node-detail";
import type { ProjectionTree } from "@/atlas/projection-tree";

export const SHARE_PATH = "/explore/tree";

function toBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = "";
  bytes.forEach((b) => {
    binary += String.fromCharCode(b);
  });
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(input: string): string {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/").padEnd(
    input.length + ((4 - (input.length % 4)) % 4),
    "=",
  );
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export interface DerivationShare {
  hubId: string;
  nodeId: string;
  /** Full derivation payload when the link carried one and it decoded cleanly. */
  snippet?: DerivationSnippet;
}

/**
 * Encode the selected node's derivation into an absolute, openable URL.
 * The payload is dropped when it would push the link past a shareable length —
 * hub + node alone still reopen the same panel, since the tree is derived.
 */
export function buildDerivationShareLink(
  tree: ProjectionTree,
  nodeId: string,
  origin?: string,
): { url: string; includedPayload: boolean; snippet: DerivationSnippet } | undefined {
  const snippet = buildDerivationSnippet(tree, nodeId);
  if (!snippet) return undefined;

  const base =
    origin ?? (typeof window !== "undefined" ? window.location.origin : "");
  const url = new URL(SHARE_PATH, base || "https://localhost");
  url.searchParams.set("hub", tree.hubId);
  url.searchParams.set("node", nodeId);

  const encoded = toBase64Url(JSON.stringify(snippet));
  const includedPayload = encoded.length <= 6000;
  if (includedPayload) url.searchParams.set("d", encoded);

  return { url: url.toString(), includedPayload, snippet };
}

/** Read a share link's state back. Unknown or corrupt payloads degrade quietly. */
export function readDerivationShare(search: {
  hub?: string;
  node?: string;
  d?: string;
}): DerivationShare | undefined {
  if (!search.node) return undefined;
  let snippet: DerivationSnippet | undefined;
  if (search.d) {
    try {
      const parsed = JSON.parse(fromBase64Url(search.d));
      if (parsed && parsed.atlas === "projection-derivation") snippet = parsed as DerivationSnippet;
    } catch {
      /* corrupt payload — the tree regenerates the node anyway */
    }
  }
  return {
    hubId: search.hub ?? snippet?.hub.id ?? "",
    nodeId: search.node,
    ...(snippet ? { snippet } : {}),
  };
}
