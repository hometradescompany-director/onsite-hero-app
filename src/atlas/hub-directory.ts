// Atlas navigation projection. It grants no authority and changes no HubId.
import { INDUSTRY_HUBS } from "./manifest";
import type { IndustryHub } from "./types";
import { SOFTWARE_HUB_LENSES } from "../modules/software/navigation";

export const HUB_DIRECTORY_PATH = "/more/hubs" as const;

export const SOFTWARE_HUB_ENTRY = {
  kind: "software",
  id: "software",
  name: "Software Hub",
  shortName: "Software",
  tagline: "Products · repositories · decisions · constraints · unknowns",
  pressureAxis: "Software as a living system — and a pressure test of the Atlas ontology.",
  accent: "info",
  to: "/more/software",
  lensCount: SOFTWARE_HUB_LENSES.length,
} as const;

export type HubDirectoryEntry =
  | (IndustryHub & { kind: "industry" })
  | typeof SOFTWARE_HUB_ENTRY;

/** Industry projections retain their original identity, standing and contracts. */
export const HUB_DIRECTORY: readonly HubDirectoryEntry[] = [
  ...INDUSTRY_HUBS.map((hub) => ({ ...hub, kind: "industry" as const })),
  SOFTWARE_HUB_ENTRY,
];
