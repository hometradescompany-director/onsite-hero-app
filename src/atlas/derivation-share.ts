// Atlas — shareable derivation links.
// A link is a projection, not a record: it carries the hub, the node and an
// encoded copy of the derivation snippet so a recipient opens the same panel
// state even before their client rebuilds the tree. Nothing is stored.
import {
  buildDerivationSnippet,
  formatDerivationText,
  formatDerivationMarkdown,
} from "@/atlas/projection-node-detail";
import type { DerivationSnippet } from "@/atlas/projection-node-detail";
import type { ProjectionTree } from "@/atlas/projection-tree";
import { validateNodeDerivation } from "@/atlas/derivation-schema";
import type { DerivationIssue } from "@/atlas/derivation-schema";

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
 * The snippet is schema-validated first: a link is a projection of the
 * derivation, so an invalid derivation must never become a shareable artefact.
 * The payload is dropped when it would push the link past a shareable length —
 * hub + node alone still reopen the same panel, since the tree is derived.
 */
export function buildDerivationShareLink(
  tree: ProjectionTree,
  nodeId: string,
  origin?: string,
):
  | { ok: true; url: string; includedPayload: boolean; snippet: DerivationSnippet; warnings: DerivationIssue[] }
  | { ok: false; errors: DerivationIssue[]; reason: string }
  | undefined {
  const snippet = buildDerivationSnippet(tree, nodeId);
  if (!snippet) return undefined;

  const check = validateNodeDerivation(tree, nodeId);
  if (!check.ok) {
    return {
      ok: false,
      errors: check.errors,
      reason: `${check.errors.length} invalid field${check.errors.length === 1 ? "" : "s"}: ${check.errors
        .slice(0, 3)
        .map((i) => i.path)
        .join(", ")}`,
    };
  }

  const base =
    origin ?? (typeof window !== "undefined" ? window.location.origin : "");
  const url = new URL(SHARE_PATH, base || "https://localhost");
  url.searchParams.set("hub", tree.hubId);
  url.searchParams.set("node", nodeId);

  const encoded = toBase64Url(JSON.stringify(snippet));
  const includedPayload = encoded.length <= 6000;
  if (includedPayload) url.searchParams.set("d", encoded);

  return { ok: true, url: url.toString(), includedPayload, snippet, warnings: check.warnings };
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

/** Trigger a browser download of the derivation snippet as a JSON file. */
export function downloadDerivationJson(
  tree: ProjectionTree,
  nodeId: string,
  filename?: string,
): { ok: true; filename: string } | { ok: false; reason: string } {
  const snippet = buildDerivationSnippet(tree, nodeId);
  if (!snippet) return { ok: false, reason: "Node not found in tree." };
  if (typeof document === "undefined" || typeof URL === "undefined") {
    return { ok: false, reason: "Download is only available in the browser." };
  }

  const safeHub = (snippet.hub.name ?? snippet.hub.id).replace(/[^a-z0-9_-]/gi, "-");
  const safeNode = snippet.node.label.replace(/[^a-z0-9_-]/gi, "-");
  const defaultName = `${safeHub}_${safeNode}_${snippet.node.id.replace(/:/g, "-")}_derivation.json`;
  const name = filename?.trim() || defaultName;

  const blob = new Blob([JSON.stringify(snippet, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  return { ok: true, filename: name };
}

/** File formats a derivation can leave the Hub as. */
export type DerivationFileFormat = "json" | "txt" | "md";

const FILE_META: Record<DerivationFileFormat, { ext: string; mime: string }> = {
  json: { ext: "json", mime: "application/json" },
  txt: { ext: "txt", mime: "text/plain" },
  md: { ext: "md", mime: "text/markdown" },
};

/**
 * Download the derivation in the chosen format. The payload is generated at
 * call time from the tree — the file is a projection, never a stored artefact.
 */
export function downloadDerivation(
  tree: ProjectionTree,
  nodeId: string,
  format: DerivationFileFormat = "json",
  filename?: string,
): { ok: true; filename: string } | { ok: false; reason: string } {
  const snippet = buildDerivationSnippet(tree, nodeId);
  if (!snippet) return { ok: false, reason: "Node not found in tree." };
  if (typeof document === "undefined" || typeof URL === "undefined") {
    return { ok: false, reason: "Download is only available in the browser." };
  }

  let body: string | undefined;
  if (format === "json") body = JSON.stringify(snippet, null, 2);
  else if (format === "txt") body = formatDerivationText(tree, nodeId);
  else body = formatDerivationMarkdown(tree, nodeId);
  if (!body) return { ok: false, reason: "Derivation could not be rendered." };

  const meta = FILE_META[format];
  const safeHub = (snippet.hub.name ?? snippet.hub.id).replace(/[^a-z0-9_-]/gi, "-");
  const safeNode = snippet.node.label.replace(/[^a-z0-9_-]/gi, "-");
  const defaultName = `${safeHub}_${safeNode}_${snippet.node.id.replace(/:/g, "-")}_derivation.${meta.ext}`;
  const name = filename?.trim() || defaultName;

  const url = URL.createObjectURL(new Blob([body], { type: meta.mime }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  return { ok: true, filename: name };
}
