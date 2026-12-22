// Atlas Genome — read-only projection over canonical registries.
import { CAMPAIGN_IDENTITIES, CAMPAIGN_ROOT } from "./campaign-identity";
import { FEDERATION_REGISTRY } from "./federation";
import { HOLON_SECTORS, HOLON_TEMPLATES } from "@/modules/holons/taxonomy";
import { HOLON_STAGES } from "@/modules/holons/stages";

export const ATLAS_GENOME_PROJECTION = "AtlasGenomeProjection/v0" as const;
export type GenomeStanding = "declared" | "implemented" | "tested" | "unknown" | "template";

export interface GenomeNode {
  readonly id: string;
  readonly label: string;
  readonly kind: "root" | "campaign" | "software" | "holon-sector" | "holon-template" | "typed-absence";
  readonly standing: GenomeStanding;
  readonly grantsAuthority: false;
  readonly truthOwner?: string;
  readonly source: string;
}
export interface GenomeEdge {
  readonly from: string;
  readonly to: string;
  readonly relationship: "stewards" | "groups" | "references" | "contains" | "has-stage";
}
export interface AtlasGenome {
  readonly schema: typeof ATLAS_GENOME_PROJECTION;
  readonly nodes: readonly GenomeNode[];
  readonly edges: readonly GenomeEdge[];
  readonly stages: typeof HOLON_STAGES;
  readonly summary: { readonly products: number; readonly campaigns: number; readonly holonTemplates: number; readonly typedAbsences: number };
}

function edgeStanding(state: string): GenomeStanding {
  if (state === "tested") return "tested";
  if (state === "implemented") return "implemented";
  if (state === "unknown" || state === "unavailable") return "unknown";
  return "declared";
}

export function buildAtlasGenome(): AtlasGenome {
  const nodes: GenomeNode[] = [{
    id: "root:endless-technologies", label: CAMPAIGN_ROOT.label, kind: "root",
    standing: "declared", grantsAuthority: false, source: CAMPAIGN_ROOT.provenance.source,
  }];
  const edges: GenomeEdge[] = [];

  for (const campaign of CAMPAIGN_IDENTITIES) {
    const campaignId = "campaign:" + campaign.id;
    nodes.push({ id: campaignId, label: campaign.label, kind: "campaign", standing: "declared", grantsAuthority: false, source: "src/modules/software/campaign-identity.ts" });
    edges.push({ from: "root:endless-technologies", to: campaignId, relationship: "stewards" });
    for (const member of campaign.members) {
      if (member.ref.kind === "software") {
        edges.push({ from: campaignId, to: "software:" + member.ref.softwareId, relationship: "references" });
      } else {
        const suffix = member.ref.kind === "cosmos" ? "cosmos:" + member.ref.bodyId : campaign.id + ":" + member.label.toLowerCase().replace(/[^a-z0-9]+/g, "-");
        const id = "typed-absence:" + suffix;
        nodes.push({ id, label: member.label, kind: "typed-absence", standing: "unknown", grantsAuthority: false, source: member.ref.kind === "cosmos" ? "src/modules/cosmos" : "src/modules/software/campaign-identity.ts" });
        edges.push({ from: campaignId, to: id, relationship: "references" });
      }
    }
  }

  for (const product of FEDERATION_REGISTRY) {
    nodes.push({
      id: "software:" + product.softwareId, label: product.displayName, kind: "software",
      standing: edgeStanding(product.atlasMount.state), grantsAuthority: false,
      truthOwner: product.canonicalTruthOwner, source: "src/modules/software/federation.ts",
    });
  }
  for (const sector of HOLON_SECTORS) {
    const sectorId = "holon-sector:" + sector.id;
    nodes.push({ id: sectorId, label: sector.title, kind: "holon-sector", standing: "declared", grantsAuthority: false, source: "src/modules/holons/taxonomy.ts" });
    edges.push({ from: "root:endless-technologies", to: sectorId, relationship: "groups" });
  }
  for (const template of HOLON_TEMPLATES) {
    const templateId = "holon-template:" + template.number;
    nodes.push({ id: templateId, label: template.displayName, kind: "holon-template", standing: "template", grantsAuthority: false, source: "src/modules/holons/taxonomy.ts" });
    edges.push({ from: "holon-sector:" + template.sector, to: templateId, relationship: "contains" });
    edges.push({ from: templateId, to: "stage:" + template.maturityState, relationship: "has-stage" });
  }
  for (const stage of HOLON_STAGES) {
    nodes.push({ id: "stage:" + stage, label: stage.replace(/_/g, " "), kind: "typed-absence", standing: stage === "template" ? "template" : "unknown", grantsAuthority: false, source: "src/modules/holons/stages.ts" });
  }

  const dedupedNodes = nodes.filter((node, index) => nodes.findIndex((candidate) => candidate.id === node.id) === index);
  const ids = new Set(dedupedNodes.map((node) => node.id));
  const validEdges = edges.filter((edge) => ids.has(edge.from) && ids.has(edge.to));
  return {
    schema: ATLAS_GENOME_PROJECTION, nodes: dedupedNodes, edges: validEdges, stages: HOLON_STAGES,
    summary: {
      products: FEDERATION_REGISTRY.length, campaigns: CAMPAIGN_IDENTITIES.length,
      holonTemplates: HOLON_TEMPLATES.length,
      typedAbsences: dedupedNodes.filter((node) => node.kind === "typed-absence").length,
    },
  };
}

export const ATLAS_GENOME_INVARIANTS = [
  "The projection owns no canonical identity or domain truth.",
  "Every node is non-authoritative; only delegated runtime boundaries can grant action.",
  "Holon templates remain templates, never implied live agents.",
  "Unresolved members remain visible as typed absences.",
] as const;
