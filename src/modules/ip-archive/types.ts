// Future Systems & IP Archive — types
// Strategic archive for future company assets: inventions, systems, brand ideas,
// process improvements, supplier concepts, and long-term innovation notes.

export const IP_CATEGORIES = [
  "Tool & Product Invention",
  "Business Systems",
  "Brand Expansion",
  "Client Experience",
] as const;

export type IpCategory = (typeof IP_CATEGORIES)[number];

export const IP_STATUSES = [
  "Raw Idea",
  "Needs Research",
  "Worth Prototyping",
  "Future Product",
  "Archived",
] as const;

export type IpStatus = (typeof IP_STATUSES)[number];

export const IP_PRIORITIES = [
  "Low",
  "Medium",
  "High",
  "Company-Changing",
] as const;

export type IpPriority = (typeof IP_PRIORITIES)[number];

export const REVIEW_HORIZONS = [
  "1 month",
  "6 months",
  "1 year",
  "5 years",
] as const;

export type ReviewHorizon = (typeof REVIEW_HORIZONS)[number];

export interface IpArchiveItem {
  id: string;
  title: string;
  category: IpCategory;
  /** One-line elevator pitch. */
  summary: string;
  /** Full narrative / pitch. */
  description: string;
  /** What pain point or gap this addresses. */
  problemSolved: string;
  /** Estimated commercial upside or strategic value. */
  commercialValue: string;
  /** Tools, materials, software, team needed. */
  requiredResources: string;
  status: IpStatus;
  priority: IpPriority;
  /** ISO date string — when to revisit / reassess. */
  reviewDate: string;
  tags: string[];
  /** Related service / trade areas from the master service library. */
  relatedServices: string[];
  notes: string;
  /** Placeholder image / doc URLs. */
  attachments: string[];
  createdAt: string;
  updatedAt: string;
}

export interface IpArchiveFilters {
  query: string;
  categories: IpCategory[];
  statuses: IpStatus[];
  priorities: IpPriority[];
  reviewHorizon: ReviewHorizon | "all";
}
