// Atlas — component classification.
//
// Architectural requirement from the sibling-hub brief: classify before
// extracting. Nothing is generalised because it *could* be shared; only
// because its contract is already clear. Everything else stays `hold`
// (Incubation Protocol) or is forked per industry.

import type { ComponentClassification, ComponentTier } from "./types";

export const TIER_LABEL: Record<ComponentTier, string> = {
  "atlas-primitive": "Atlas primitive",
  "reusable-cross-industry": "Reusable cross-industry",
  "industry-projection": "Industry projection",
  "htc-specific": "HTC-specific",
};

export const TIER_ORDER: ComponentTier[] = [
  "atlas-primitive",
  "reusable-cross-industry",
  "industry-projection",
  "htc-specific",
];

export const CLASSIFICATION: ComponentClassification[] = [
  // ---------- Atlas primitives ----------
  { path: "src/modules/registry", name: "Universal Registry Framework", tier: "atlas-primitive", posture: "extracted",
    rationale: "Registry is a ratified primitive. Both siblings declare registries through the same contract with no shape change." },
  { path: "src/modules/steward/lib/emit.functions.ts", name: "Event spine (system_events)", tier: "atlas-primitive", posture: "extracted",
    rationale: "Event survives every comparison. Healthcare requires immutability, Stewardship requires longevity; neither requires a different contract." },
  { path: "src/modules/relationships", name: "Relationship engine (edges/attributes/costs)", tier: "atlas-primitive", posture: "extracted",
    rationale: "Edges + attributes carry clinical care-team membership and property nesting without new join tables." },
  { path: "src/modules/registry/lib/provenance.functions.ts", name: "Provenance", tier: "atlas-primitive", posture: "extracted",
    rationale: "Both siblings raise provenance from useful to legally binding. Same contract, higher stakes." },
  { path: "src/modules/permissions", name: "Capability / permission layer", tier: "atlas-primitive", posture: "extract-next",
    rationale: "Capability is primitive, but the current implementation assumes the operator grants access. Healthcare consent inverts the grantor." },
  { path: "src/modules/identity-coherence", name: "Identity Coherence Budget (C11)", tier: "atlas-primitive", posture: "hold",
    rationale: "Pure evaluator, industry-agnostic. Held because the fragile-band question and discontinuity semantics are unresolved." },

  // ---------- Reusable cross-industry ----------
  { path: "src/components/htc/*", name: "HtcCard / MetricCard / SectionHeader / LivePulse / EventStream", tier: "reusable-cross-industry", posture: "extracted",
    rationale: "Purely presentational Mission Control primitives. Named HTC by history, not by coupling." },
  { path: "src/modules/entity-core", name: "Entity core (notes / attachments / relationships / link-or-create)", tier: "reusable-cross-industry", posture: "extracted",
    rationale: "Clinical notes and property records are the same contract with different labels. Lexicon handles the naming." },
  { path: "src/components/CommandPalette.tsx", name: "Command palette / procedural actions", tier: "reusable-cross-industry", posture: "extract-next",
    rationale: "Action surface is universal; the action set is industry-specific. Needs an action-provider seam before extraction." },
  { path: "src/components/AppShell.tsx", name: "App shell + bottom navigation", tier: "reusable-cross-industry", posture: "extract-next",
    rationale: "Shell chrome transfers; the five tabs do not. Tabs must come from the active hub, not a module constant." },
  { path: "src/modules/consoles", name: "Console layer (Domain → Console → Module)", tier: "reusable-cross-industry", posture: "extract-next",
    rationale: "Both siblings map cleanly onto Domain/Console. Held short of full extraction while contradiction #1 (Domain vs Console) is open." },
  { path: "src/components/virtual.tsx", name: "Virtualised list primitives", tier: "reusable-cross-industry", posture: "extracted",
    rationale: "One property with thousands of subordinate identities makes virtualisation mandatory, not optional." },
  { path: "src/modules/document-intake", name: "Document intake → relationship resolution", tier: "reusable-cross-industry", posture: "hold",
    rationale: "The pattern transfers (referral letters, inspection reports). The extraction contract does not exist yet." },
  { path: "src/modules/devices", name: "Devices registry + heartbeat", tier: "reusable-cross-industry", posture: "extracted",
    rationale: "Clinical instruments and building sensors are the same identity class as field devices." },

  // ---------- Industry projections ----------
  { path: "src/atlas/industries/*", name: "Continuity spines", tier: "industry-projection", posture: "fork-per-industry",
    rationale: "A spine is an industry's answer to how reality moves. It must differ per hub or the hub is a skin." },
  { path: "src/modules/dashboard", name: "Today / home dashboard", tier: "industry-projection", posture: "fork-per-industry",
    rationale: "Salience differs absolutely: shift deterioration vs 25-year degradation forecast." },
  { path: "src/modules/intelligence", name: "Pillar KPI grid", tier: "industry-projection", posture: "fork-per-industry",
    rationale: "Metric selection is an industry judgement. The rendering primitives are shared; the metrics are not." },
  { path: "src/modules/properties", name: "Property OS", tier: "industry-projection", posture: "extract-next",
    rationale: "Property survives as Place. Its HTC projection (jobs on a site) does not — Stewardship needs Building/Space nesting beneath it." },

  // ---------- HTC-specific ----------
  { path: "src/modules/pricing", name: "Pricing engine + formula", tier: "htc-specific", posture: "fork-per-industry",
    rationale: "Trade margin/markup logic. Healthcare has no equivalent; Stewardship uses budget envelopes instead." },
  { path: "src/modules/assemblies", name: "Assemblies / quote modules / materials", tier: "htc-specific", posture: "fork-per-industry",
    rationale: "Construction build blocks. The composition pattern may be universal; these instances are not." },
  { path: "src/modules/supplier-hub", name: "Supplier hub / procurement", tier: "htc-specific", posture: "fork-per-industry",
    rationale: "Trade supply chain, PowerPass launch, wishlists. No sibling analogue worth sharing." },
  { path: "src/modules/customer-portal", name: "Customer portal", tier: "htc-specific", posture: "hold",
    rationale: "Token-scoped external view is likely universal (patient portal, owner portal) but current implementation is customer-shaped throughout." },
  { path: "src/modules/quotes", name: "Quote lifecycle", tier: "htc-specific", posture: "hold",
    rationale: "Directly implicated in contradiction #2. Do not generalise until Quote/Job/Invoice/Project identity resolves." },
  { path: "src/modules/trade-assistant", name: "Trade Assistant", tier: "htc-specific", posture: "fork-per-industry",
    rationale: "Domain-specialist agent. The agent lifecycle (C6) may be universal; this specialist is not." },
];

export function byTier(tier: ComponentTier) {
  return CLASSIFICATION.filter((c) => c.tier === tier);
}

export function tierCounts() {
  return TIER_ORDER.map((t) => ({ tier: t, count: byTier(t).length }));
}
