// Atlas navigation projection. It grants no authority and changes no HubId.
import { INDUSTRY_HUBS } from "./manifest";
import type { IndustryHub } from "./types";
import { SOFTWARE_HUB_LENSES } from "../modules/software/navigation";

export const HUB_DIRECTORY_PATH = "/more/hubs" as const;

// Internal Atlas topology lens; never a customer hub or active industry.
export const SOFTWARE_CONSTELLATION = {
  name: "Software Constellation",
  tagline: "Atlas topology · products · repositories · relationships · evidence",
  to: "/more/software",
  lensCount: SOFTWARE_HUB_LENSES.length,
} as const;

// Existing federated customer project. Its GitHub authority is independent of navigation.
export const GITHUB_DEVELOPMENT_DESK = {
  kind: "external-product",
  id: "github-development-desk",
  name: "Atlas GitHub Development Desk",
  shortName: "Development Desk",
  tagline: "Repositories · pull requests · engineering evidence",
  pressureAxis: "Live GitHub connection requires commissioning; the current project is a snapshot.",
  accent: "info",
  href: "https://engineering-evidence-atlas.lovable.app",
} as const;

export type HubDirectoryEntry =
  (IndustryHub & { kind: "industry" }) | typeof GITHUB_DEVELOPMENT_DESK;

/** Industry projections retain their original identity, standing and contracts. */
export const HUB_DIRECTORY: readonly HubDirectoryEntry[] = [
  ...INDUSTRY_HUBS.map((hub) => ({ ...hub, kind: "industry" as const })),
  GITHUB_DEVELOPMENT_DESK,
];
