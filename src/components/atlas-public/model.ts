import type { LucideIcon } from "lucide-react";
import {
  Activity,
  Fingerprint,
  GitBranch,
  Network,
  ScanSearch,
  ShieldCheck,
} from "lucide-react";

export type AtlasPublicNodeId =
  | "atlas-core"
  | "continuity"
  | "topology"
  | "provenance"
  | "security"
  | "integrations"
  | "observability";

export type AtlasPublicDestination =
  | "/atlas"
  | "/explore/tree"
  | "/more/software/provenance"
  | "/more/diamond"
  | "/more/software"
  | "/more/software/observations";

export interface AtlasPublicNode {
  id: AtlasPublicNodeId;
  label: string;
  shortLabel: string;
  eyebrow: string;
  description: string;
  detail: string;
  to: AtlasPublicDestination;
  action: string;
  access: "Public" | "Sign-in required";
  icon: LucideIcon;
  position: readonly [number, number, number];
}

export const ATLAS_CORE = {
  id: "atlas-core" as const,
  label: "Atlas constitutional layer",
  shortLabel: "Atlas",
  eyebrow: "Whole-system view",
  description:
    "Identity, events, relationships, evidence and stewardship remain coherent as systems change.",
  detail:
    "Atlas coordinates boundaries and continuity. Connected products keep their own authority and canonical truth.",
  to: "/atlas" as const,
  action: "Enter Atlas",
  access: "Sign-in required" as const,
  icon: Fingerprint,
  position: [0, 0.25, 0] as const,
};

export const ATLAS_PUBLIC_NODES: readonly AtlasPublicNode[] = [
  {
    id: "continuity",
    label: "Continuity & context",
    shortLabel: "Continuity",
    eyebrow: "Identity through change",
    description: "Carry identity, context and consequence forward without flattening history.",
    detail:
      "The Atlas surface joins stable identity to event-derived context while preserving prior states and explicit uncertainty.",
    to: "/atlas",
    action: "Open continuity layer",
    access: "Sign-in required",
    icon: GitBranch,
    position: [-5.4, 1.15, -1.7],
  },
  {
    id: "topology",
    label: "Topology & relationships",
    shortLabel: "Topology",
    eyebrow: "Derived system map",
    description: "Inspect how domains, registries and systems relate without creating another truth store.",
    detail:
      "The public projection tree is generated from declared structure. It is a navigable model, not operational data.",
    to: "/explore/tree",
    action: "Explore topology",
    access: "Public",
    icon: Network,
    position: [-3.3, 0.35, 4.1],
  },
  {
    id: "provenance",
    label: "Provenance & evidence",
    shortLabel: "Provenance",
    eyebrow: "Attributable claims",
    description: "Keep source, standing and prior states attached to what Atlas can claim.",
    detail:
      "Evidence remains attributable; unknown and unsupported states remain typed rather than being promoted into certainty.",
    to: "/more/software/provenance",
    action: "Inspect provenance",
    access: "Public",
    icon: ScanSearch,
    position: [2.8, 1.55, 4.25],
  },
  {
    id: "security",
    label: "Security / Diamond",
    shortLabel: "Security",
    eyebrow: "Bounded defensive interface",
    description: "Separate observation, evidence and authority at the security boundary.",
    detail:
      "Diamond is a bounded defensive specialization. Its connection to Atlas does not grant general Atlas authority.",
    to: "/more/diamond",
    action: "Open Diamond",
    access: "Sign-in required",
    icon: ShieldCheck,
    position: [5.45, 0.55, -1.15],
  },
  {
    id: "integrations",
    label: "Data & integrations",
    shortLabel: "Integrations",
    eyebrow: "Governed crossings",
    description: "Expose narrow capabilities through explicit contracts and default-deny boundaries.",
    detail:
      "The Software Hub records product identity, contracts, capabilities, provenance and edge status without absorbing product truth.",
    to: "/more/software",
    action: "Open Software Hub",
    access: "Public",
    icon: Fingerprint,
    position: [3.35, 1.05, -4.1],
  },
  {
    id: "observability",
    label: "Analytics & observability",
    shortLabel: "Observability",
    eyebrow: "Evidence before status",
    description: "Separate what has been observed from what is merely declared or expected.",
    detail:
      "Atlas presents recorded observations and typed edge states. This public scene does not imply live health or fabricated telemetry.",
    to: "/more/software/observations",
    action: "View observations",
    access: "Public",
    icon: Activity,
    position: [-2.55, 0.75, -4.45],
  },
];

export function getAtlasPublicNode(id: AtlasPublicNodeId | null) {
  if (id === "atlas-core") return ATLAS_CORE;
  return ATLAS_PUBLIC_NODES.find((node) => node.id === id) ?? null;
}