// Software Hub — searchable projection of the declared registry content.
//
// This is derived from the existing registry arrays only. It creates no new
// authority, storage, events or canonical state.
import {
  AGENTS,
  CHANGES,
  CONSTRAINTS,
  DECISIONS,
  DEPENDENCIES,
  DEPLOYMENTS,
  ENVIRONMENTS,
  EVENTS,
  MODULES,
  OBSERVATIONS,
  PRODUCTS,
  QUESTIONS,
  REPOSITORIES,
} from "./registry";

export type SoftwareSearchCategory =
  | "Products"
  | "Repositories"
  | "Modules"
  | "Dependencies"
  | "Environments"
  | "Deployments"
  | "Decisions"
  | "Constraints"
  | "Events"
  | "Observations"
  | "Agents"
  | "Changes"
  | "Questions";

export interface SoftwareSearchItem {
  id: string;
  name: string;
  category: SoftwareSearchCategory;
  href: string;
  summary: string;
  tags: string[];
  searchText: string;
}

const CATEGORY_HREF: Record<SoftwareSearchCategory, string> = {
  Products: "/more/software/products",
  Repositories: "/more/software/repositories",
  Modules: "/more/software/modules",
  Dependencies: "/more/software/dependencies",
  Environments: "/more/software/deployments",
  Deployments: "/more/software/deployments",
  Decisions: "/more/software/decisions",
  Constraints: "/more/software/constraints",
  Events: "/more/software/events",
  Observations: "/more/software/observations",
  Agents: "/more/software/agents",
  Changes: "/more/software/changes",
  Questions: "/more/software/questions",
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function fieldText(value: unknown): string {
  if (!isRecord(value)) return "";
  if (value.kind === "known") return flattenText(value.value).join(" ");
  if (value.kind === "unknown") return [value.absence, value.question].filter(Boolean).join(" ");
  return "";
}

function flattenText(value: unknown, depth = 0): string[] {
  if (depth > 4 || value === null || value === undefined) return [];
  if (["string", "number", "boolean"].includes(typeof value)) return [String(value)];
  if (Array.isArray(value)) return value.flatMap((entry) => flattenText(entry, depth + 1));
  if (!isRecord(value)) return [];
  if (value.kind === "known" || value.kind === "unknown") return [fieldText(value)];
  return Object.entries(value).flatMap(([key, entry]) => [key, ...flattenText(entry, depth + 1)]);
}

function textFrom(source: Record<string, unknown>, preferred: string[]): string {
  const matches = preferred.flatMap((key) => flattenText(source[key]));
  return matches.join(" ").replace(/\s+/g, " ").trim();
}

function words(...values: unknown[]): string[] {
  return values
    .flatMap((value) => flattenText(value))
    .flatMap((value) => value.split(/[\s·,;/]+/))
    .map((value) => value.trim().toLowerCase())
    .filter((value) => value.length > 2)
    .filter((value, index, all) => all.indexOf(value) === index)
    .slice(0, 8);
}

function item(
  category: SoftwareSearchCategory,
  id: string,
  name: string,
  source: object,
  preferred: string[],
  extraTags: string[] = [],
): SoftwareSearchItem {
  const record = source as Record<string, unknown>;
  const summary = textFrom(record, preferred) || "Declared registry entry with no summary field.";
  const tags = [category.toLowerCase(), ...extraTags, ...words(record.kind, record.lifecycle, record.domain, record.status)]
    .filter((tag) => tag.length > 0)
    .filter((tag, index, all) => all.indexOf(tag) === index)
    .slice(0, 10);
  const searchText = [id, name, category, summary, tags.join(" "), flattenText(record).join(" ")]
    .join(" ")
    .toLowerCase();
  return { id, name, category, href: CATEGORY_HREF[category], summary, tags, searchText };
}

export const SOFTWARE_SEARCH_INDEX: SoftwareSearchItem[] = [
  ...PRODUCTS.map((entry) => item("Products", entry.id, entry.name, entry, ["purpose", "risks", "interfaces"], [entry.lifecycle])),
  ...REPOSITORIES.map((entry) => item("Repositories", entry.id, entry.name, entry, ["purpose", "provider", "deploymentStatus", "testStatus"], [entry.lifecycle])),
  ...MODULES.map((entry) => item("Modules", entry.id, entry.name, entry, ["purpose"], [entry.lifecycle])),
  ...DEPENDENCIES.map((entry) => item("Dependencies", entry.id, entry.name, entry, ["purpose", "concerns", "versionConstraint"], [entry.dependencyClass])),
  ...ENVIRONMENTS.map((entry) => item("Environments", entry.id, entry.name, entry, ["deployedVersion", "configurationProvenance"], [entry.tier])),
  ...DEPLOYMENTS.map((entry) => item("Deployments", entry.id, entry.id, entry, ["version", "outcome", "authorisedBy"], [entry.outcome])),
  ...DECISIONS.map((entry) => item("Decisions", entry.id, entry.question, entry, ["question", "context", "chosen", "consequence"], [entry.lifecycle, entry.reversibility])),
  ...CONSTRAINTS.map((entry) => item("Constraints", entry.id, entry.name, entry, ["statement", "rationale", "verdict"], [entry.constraintType, entry.verdict])),
  ...EVENTS.map((entry) => item("Events", entry.id, entry.summary, entry, ["summary", "verb"], [entry.verb])),
  ...OBSERVATIONS.map((entry) => item("Observations", entry.id, entry.statement, entry, ["statement", "evidence"], [entry.status])),
  ...AGENTS.map((entry) => item("Agents", entry.id, entry.name, entry, ["purpose", "permissions", "allowedActions", "prohibitedActions"], [entry.currentAuthority])),
  ...CHANGES.map((entry) => item("Changes", entry.id, entry.title, entry, ["title", "reference", "note"], [entry.state, entry.kind])),
  ...QUESTIONS.map((entry) => item("Questions", entry.id, entry.question, entry, ["question", "whyItMatters"], [entry.category, entry.status])),
];
