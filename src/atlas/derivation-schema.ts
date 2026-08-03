// Atlas — derivation snippet schema.
//
// A derivation snippet is evidence, not decoration: it is copied, shared and
// pasted into other systems. Before it leaves the Hub it must be checkable —
// a snippet that cannot be validated cannot be trusted downstream.
//
// Errors block export (the payload would misrepresent the projection).
// Warnings do not (the projection is honest but thin — usually a node that
// genuinely maintains no relationships yet).

import { z } from "zod";
import { buildDerivationSnippet } from "@/atlas/projection-node-detail";
import type { DerivationSnippet } from "@/atlas/projection-node-detail";
import type { ProjectionTree } from "@/atlas/projection-tree";

const NODE_KINDS = ["core", "domain", "registry", "system", "frontier", "adjacent-hub"] as const;

const nonEmpty = (label: string) => z.string().trim().min(1, `${label} is empty`);

const linkSchema = z.object({
  label: nonEmpty("link label"),
  relation: nonEmpty("link relation"),
  nodeId: z.string().trim().min(1).optional(),
});

const chainStepSchema = z.object({
  depth: z.number().int().min(0, "depth must be zero or greater"),
  id: nonEmpty("chain step id"),
  kind: z.enum(NODE_KINDS),
  label: nonEmpty("chain step label"),
  badge: z.string().trim().min(1).optional(),
  derivation: nonEmpty("chain step derivation"),
});

export const derivationSnippetSchema = z.object({
  atlas: z.literal("projection-derivation"),
  version: z.literal(1),
  generatedAt: z.iso.datetime({ message: "generatedAt must be an ISO timestamp" }),
  hub: z.object({
    id: nonEmpty("hub id"),
    name: z.string().trim().min(1).optional(),
  }),
  node: z.object({
    id: nonEmpty("node id"),
    kind: z.enum(NODE_KINDS),
    label: nonEmpty("node label"),
    badge: z.string().trim().min(1).optional(),
    owns: z.string().trim().min(1).optional(),
  }),
  chain: z.array(chainStepSchema).min(1, "chain must contain at least the node itself"),
  fields: z.record(z.string(), z.string()),
  rules: z.array(nonEmpty("rule")).min(1, "a node must carry at least one derivation rule"),
  links: z.record(z.string(), z.array(linkSchema)),
});

export interface DerivationIssue {
  /** Dotted path to the offending field, e.g. `chain.2.derivation`. */
  path: string;
  message: string;
  severity: "error" | "warning";
}

export interface DerivationValidation {
  ok: boolean;
  /** True when nothing at all was flagged, including warnings. */
  clean: boolean;
  issues: DerivationIssue[];
  errors: DerivationIssue[];
  warnings: DerivationIssue[];
  snippet?: DerivationSnippet;
}

/** Coherence checks the schema cannot express — structure vs. meaning. */
function coherenceWarnings(snippet: DerivationSnippet): DerivationIssue[] {
  const out: DerivationIssue[] = [];

  const last = snippet.chain[snippet.chain.length - 1];
  if (last && last.id !== snippet.node.id) {
    out.push({
      path: "chain",
      message: "Chain does not terminate at the selected node.",
      severity: "error",
    });
  }
  if (snippet.chain[0] && snippet.chain[0].depth !== 0) {
    out.push({ path: "chain.0.depth", message: "Chain does not start at the Core (depth 0).", severity: "error" });
  }
  if (Object.keys(snippet.fields).length === 0) {
    out.push({ path: "fields", message: "No core fields carried by this node.", severity: "warning" });
  }
  const linkCount = Object.values(snippet.links).reduce((n, g) => n + g.length, 0);
  if (linkCount === 0 && snippet.node.kind !== "frontier") {
    out.push({
      path: "links",
      message: "No relationships recorded — the node is generated but unconnected.",
      severity: "warning",
    });
  }
  if (!snippet.hub.name) {
    out.push({ path: "hub.name", message: "Hub name missing; only the id will travel.", severity: "warning" });
  }
  return out;
}

/** Validate an already-built snippet. */
export function validateDerivationSnippet(snippet: unknown): DerivationValidation {
  const parsed = derivationSnippetSchema.safeParse(snippet);

  const issues: DerivationIssue[] = [];
  if (!parsed.success) {
    parsed.error.issues.forEach((i) => {
      issues.push({
        path: i.path.length ? i.path.join(".") : "(root)",
        message: i.message,
        severity: "error",
      });
    });
  } else {
    issues.push(...coherenceWarnings(parsed.data as DerivationSnippet));
  }

  const errors = issues.filter((i) => i.severity === "error");
  const warnings = issues.filter((i) => i.severity === "warning");
  return {
    ok: errors.length === 0,
    clean: issues.length === 0,
    issues,
    errors,
    warnings,
    ...(parsed.success ? { snippet: parsed.data as DerivationSnippet } : {}),
  };
}

/** Build then validate in one step, for the copy/share/download path. */
export function validateNodeDerivation(tree: ProjectionTree, nodeId: string): DerivationValidation {
  const snippet = buildDerivationSnippet(tree, nodeId);
  if (!snippet) {
    const issue: DerivationIssue = {
      path: "(root)",
      message: "Node not found in this projection tree.",
      severity: "error",
    };
    return { ok: false, clean: false, issues: [issue], errors: [issue], warnings: [] };
  }
  return validateDerivationSnippet(snippet);
}
