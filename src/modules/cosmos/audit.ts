// Cosmos audit scope — pure.
//
// Any inspected body can be asked: "who has touched you, who may touch you,
// and who was refused?" That question is answered by three real substrates:
//
//   reads / writes      system_events + gateway_requests (verb=read)
//   capability grants   gateway_capabilities (scoped by subject_kind)
//   denied attempts     gateway_requests(allowed=false) + permission_checks(allowed=false)
//
// Cosmos invents nothing here either: the scope of a body is derived from the
// same manifests that produced the body.

import { REGISTRY_MANIFEST } from "@/modules/registry";
import { traitsOf } from "./orbits";
import type { CosmosNode } from "./types";

export interface CosmosAuditScope {
  /** Event-name prefixes owned by this body and its children. */
  prefixes: string[];
  /** Domains (pillars) this body touches. */
  domains: string[];
  /** Subject kinds (registry kinds / entity types) this body is responsible for. */
  subjects: string[];
}

function collectSubjects(node: CosmosNode, into: Set<string>) {
  const [head, ...rest] = node.id.split(":");
  if (head === "registry" || head === "belt") {
    into.add(rest.join(":"));
  } else if (head === "module") {
    const moduleId = rest[rest.length - 1];
    if (moduleId) into.add(moduleId);
  } else if (head === "console" || head === "domain") {
    into.add(rest.join(":"));
  }
  for (const child of node.children) collectSubjects(child, into);
}

/** Everything needed to interrogate the audit substrates for one body. */
export function auditScopeOf(node: CosmosNode): CosmosAuditScope {
  const { prefixes, domains } = traitsOf(node);
  const subjects = new Set<string>();
  collectSubjects(node, subjects);

  // A domain-level body also answers for every registry it owns.
  if (node.id.startsWith("domain:")) {
    for (const r of REGISTRY_MANIFEST) {
      if (domains.includes(r.pillar)) subjects.add(r.kind);
    }
  }

  return {
    prefixes: prefixes.slice(0, 40),
    domains: domains.slice(0, 20),
    subjects: [...subjects].slice(0, 60),
  };
}
