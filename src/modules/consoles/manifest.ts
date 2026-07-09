// Console manifest — declarative Domains + Consoles.
//
// This is data, not behaviour. Nothing in this file causes a UI to render,
// a route to exist, or a module to move. Later phases consume it.
//
// Domains are drawn from the Hub's original five pillars. Finance,
// Relationships, Scheduling, and Inventory are intentionally NOT Domains —
// they are modules. Every industry has them; they do not define the OS.

import type { ConsoleManifest } from "./types";

export const CONSOLE_MANIFEST: ConsoleManifest = {
  version: "0.1.0",
  domains: [
    {
      id: "operations",
      name: "Operations",
      tagline: "The doing.",
      ownedRegistries: [
        "job",
        "quote",
        "assembly",
        "material",
        "quote_module",
        "task",
        "sop",
      ],
      subscribedEventPatterns: [
        "job.*",
        "quote.*",
        "material.*",
        "assembly.*",
        "schedule.*",
      ],
      residentSpecialistIds: [],
      defaultConsoleId: "operations.today",
    },
    {
      id: "intelligence",
      name: "Intelligence",
      tagline: "The knowing.",
      ownedRegistries: ["metric", "analytic", "cost_history", "ai_memory"],
      subscribedEventPatterns: [
        "metric.*",
        "analytic.*",
        "cost.*",
        "ai.*",
      ],
      residentSpecialistIds: [],
      defaultConsoleId: "intelligence.pulse",
    },
    {
      id: "communications",
      name: "Communications",
      tagline: "The signalling.",
      ownedRegistries: ["communication", "notification", "message"],
      subscribedEventPatterns: [
        "communication.*",
        "message.*",
        "notification.*",
      ],
      residentSpecialistIds: [],
      defaultConsoleId: "communications.inbox",
    },
    {
      id: "steward",
      name: "Steward",
      tagline: "The governing.",
      ownedRegistries: [
        "system_event",
        "permission",
        "role",
        "user_role",
        "approval",
        "business_rule",
        "registry_definition",
      ],
      subscribedEventPatterns: [
        "permission.*",
        "approval.*",
        "role.*",
        "system.*",
        "registry.*",
        "trust.*",
      ],
      residentSpecialistIds: [],
      defaultConsoleId: "steward.registry",
    },
    {
      id: "strategy",
      name: "Strategy",
      tagline: "The growing.",
      ownedRegistries: ["lead", "ip_archive"],
      subscribedEventPatterns: ["lead.*", "ip.*", "experiment.*"],
      residentSpecialistIds: [],
      defaultConsoleId: "strategy.pipeline",
    },
  ],

  // Consoles: at least one per Domain. Multiple Consoles per Domain are
  // supported by the type (e.g. Operations → Field / Office / Yard) and
  // will be added when a real second projection is needed.
  consoles: [
    {
      id: "operations.today",
      domainId: "operations",
      name: "Today",
      purpose: "What is happening, what needs attention, what happens next.",
      mounts: [
        { moduleId: "jobs", presentation: "dock", order: 10 },
        { moduleId: "quotes", presentation: "dock", order: 20 },
        { moduleId: "assemblies", presentation: "dock", order: 30 },
        { moduleId: "materials", presentation: "dock", order: 40 },
        { moduleId: "quote-modules", presentation: "dock", order: 50 },
      ],
    },
    {
      id: "intelligence.pulse",
      domainId: "intelligence",
      name: "Pulse",
      purpose: "System pulse, pillar KPIs, cost signals, live event feed.",
      mounts: [
        { moduleId: "intelligence", presentation: "fullscreen", order: 10 },
        { moduleId: "cost-review", presentation: "dock", order: 20 },
        { moduleId: "dashboard", presentation: "ambient", order: 30 },
      ],
    },
    {
      id: "communications.inbox",
      domainId: "communications",
      name: "Inbox",
      purpose: "Every signal in, every signal out, linked to entities.",
      mounts: [
        { moduleId: "communications", presentation: "fullscreen", order: 10 },
        { moduleId: "relationships", presentation: "panel", order: 20 },
      ],
    },
    {
      id: "steward.registry",
      domainId: "steward",
      name: "Registry Console",
      purpose: "The Operating System watching itself.",
      mounts: [
        { moduleId: "registry", presentation: "fullscreen", order: 10 },
        { moduleId: "permissions", presentation: "dock", order: 20 },
        { moduleId: "business-rules", presentation: "dock", order: 30 },
        { moduleId: "steward", presentation: "ambient", order: 40 },
      ],
    },
    {
      id: "strategy.pipeline",
      domainId: "strategy",
      name: "Pipeline",
      purpose: "Future systems, prospects, invention vault.",
      mounts: [
        { moduleId: "ip-archive", presentation: "fullscreen", order: 10 },
      ],
    },
  ],
};

export function getDomain(id: string) {
  return CONSOLE_MANIFEST.domains.find((d) => d.id === id);
}

export function getConsole(id: string) {
  return CONSOLE_MANIFEST.consoles.find((c) => c.id === id);
}

export function consolesForDomain(domainId: string) {
  return CONSOLE_MANIFEST.consoles.filter((c) => c.domainId === domainId);
}
