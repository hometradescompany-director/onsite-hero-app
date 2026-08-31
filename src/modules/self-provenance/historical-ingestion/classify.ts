// Cheap first-pass classification — deterministic metadata only.
//
// This is ROUTING METADATA. An app name is never a historical fact: knowing a
// screenshot came from GitHub says nothing about what happened in Atlas.

import type { SourceCategory } from "./types";

/** Ordered, inspectable. First match wins so classification is deterministic. */
export const CATEGORY_PATTERNS: ReadonlyArray<{ category: SourceCategory; pattern: RegExp }> = [
  { category: "lovable", pattern: /lovable/i },
  { category: "github", pattern: /github/i },
  { category: "atlas_ui", pattern: /\batlas\b|hometradesco|htc[-_]hub/i },
  { category: "chatgpt", pattern: /chatgpt|openai/i },
  { category: "browser", pattern: /chrome|firefox|safari|brave|edge/i },
  { category: "email", pattern: /gmail|outlook|mail/i },
  { category: "messages", pattern: /messages|whatsapp|signal|telegram|sms/i },
  { category: "social", pattern: /instagram|facebook|twitter|linkedin|tiktok|reddit/i },
  { category: "gallery", pattern: /gallery|photos|camera|img[-_]\d/i },
];

/** Deterministic, pure, and total. Creates no facts beyond the filename. */
export function classifyByFilename(filename: string): SourceCategory {
  if (!filename || !filename.trim()) return "unknown";
  for (const { category, pattern } of CATEGORY_PATTERNS) {
    if (pattern.test(filename)) return category;
  }
  return /^screenshot_/i.test(filename) ? "other" : "unknown";
}

/**
 * Categories skipped by default from the expensive image pass. Skipping is a
 * policy statement (cost + privacy posture), not a claim about content.
 */
export const DEFAULT_SKIPPED_CATEGORIES: readonly SourceCategory[] = [
  "messages",
  "email",
  "social",
  "gallery",
];

export interface ClassificationPolicy {
  skippedCategories: readonly SourceCategory[];
}

export const DEFAULT_CLASSIFICATION_POLICY: ClassificationPolicy = {
  skippedCategories: DEFAULT_SKIPPED_CATEGORIES,
};

export function isSkippedCategory(
  category: SourceCategory,
  policy: ClassificationPolicy = DEFAULT_CLASSIFICATION_POLICY,
): boolean {
  return policy.skippedCategories.includes(category);
}
