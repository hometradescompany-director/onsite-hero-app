// Home Trades Hub — the origin industry projection.
//
// Declared here in the same shape as its siblings so that comparison is
// structural rather than rhetorical. This file does not replace the live HTC
// implementation under src/modules/** — it describes it in sibling terms.

import type { IndustryHub } from "../types";

export const HTC_HUB: IndustryHub = {
  id: "htc",
  name: "Home Trades Hub",
  shortName: "Home Trades",
  tagline: "Procedural operating system for residential construction.",
  pressureAxis:
    "Operational, commercial and procedure-heavy. Fast-moving work, single operator authority, money attached to almost every event.",
  accent: "primary",
  status: "live",

  spine: [
    { id: "lead", name: "Lead", owns: "Unqualified intent to buy.", emits: ["lead.created", "lead.qualified", "lead.lost"] },
    { id: "quote", name: "Quote", owns: "Priced proposal derived from procedures.", emits: ["quote.created", "quote.sent", "quote.accepted", "quote.declined"] },
    { id: "job", name: "Job", owns: "Committed work in execution.", emits: ["job.created", "job.scheduled", "job.completed"] },
    { id: "invoice", name: "Invoice", owns: "Claim on money for work done.", emits: ["invoice.issued", "invoice.paid", "invoice.overdue"] },
    { id: "project", name: "Project", owns: "Multi-job arc against one property.", emits: ["project.opened", "project.closed"] },
    { id: "maintenance", name: "Maintenance Record", owns: "Durable memory of what was done to a property.", emits: ["maintenance.recorded"] },
  ],

  registries: [
    { kind: "customer", name: "Customers", spineStageId: "lead", status: "live", eventPrefix: "customer.", description: "Person or business we sell to.", relatesTo: ["property", "quote", "job", "invoice"],
      pressure: "Assumed universal. Property Stewardship refutes it — a customer is a Party in a role." },
    { kind: "property", name: "Properties", spineStageId: "job", status: "live", eventPrefix: "property.", description: "Site with its own timeline and health.", relatesTo: ["customer", "job", "property_asset"],
      pressure: "Survives both siblings. Strongest candidate for Place as substrate." },
    { kind: "quote", name: "Quotes", spineStageId: "quote", status: "live", eventPrefix: "quote.", description: "Priced, procedure-derived proposal.", relatesTo: ["customer", "job", "assembly", "material"],
      pressure: "Quote/Job/Invoice as three identities is under contradiction #2. Healthcare's single Encounter is the counter-model." },
    { kind: "job", name: "Jobs", spineStageId: "job", status: "live", eventPrefix: "job.", description: "Committed work in execution.", relatesTo: ["quote", "property", "task", "invoice"], pressure: "See contradiction #2." },
    { kind: "invoice", name: "Invoices", spineStageId: "invoice", status: "live", eventPrefix: "invoice.", description: "Claim on money.", relatesTo: ["job", "customer"], pressure: "Finance is a module in every industry, never a Domain. Both siblings confirm." },
    { kind: "sop", name: "Procedures & SOPs", spineStageId: "quote", status: "live", eventPrefix: "sop.", description: "Standard procedures that generate pricing and execution.", relatesTo: ["assembly", "task", "quote"],
      pressure: "Reappears as Clinical Protocol and Maintenance Standard. Procedure looks genuinely universal." },
    { kind: "system_event", name: "System Events", spineStageId: "maintenance", status: "live", eventPrefix: "system.", description: "The Steward spine — every change, timestamped and attributed.", relatesTo: [],
      pressure: "Unchallenged by either sibling. Event is substrate." },
  ],

  consoles: [
    { id: "operations.today", hubId: "htc", domainId: "operations", name: "Today", purpose: "What is happening, what needs attention, what happens next.", registryKinds: ["job", "quote", "task"], subscribedEventPatterns: ["job.*", "quote.*", "schedule.*"],
      answers: { happening: "Live jobs and today's schedule.", attention: "Stalled quotes and overdue jobs.", next: "Tomorrow's committed work." } },
    { id: "intelligence.pulse", hubId: "htc", domainId: "intelligence", name: "Pulse", purpose: "System pulse, KPIs, cost signals, live event feed.", registryKinds: ["system_event"], subscribedEventPatterns: ["metric.*", "cost.*"],
      answers: { happening: "System throughput and cost movement.", attention: "Margin erosion and price drift.", next: "Quotes needing re-pricing." } },
    { id: "steward.registry", hubId: "htc", domainId: "steward", name: "Registry Console", purpose: "The operating system watching itself.", registryKinds: ["system_event"], subscribedEventPatterns: ["registry.*", "permission.*"],
      answers: { happening: "Registry health and duty compliance.", attention: "Tables without event triggers.", next: "Registries ready to graduate." } },
  ],

  lexicon: {
    Customer: "Customer",
    Job: "Job",
    Quote: "Quote",
    Invoice: "Invoice",
    Property: "Property",
    Task: "Task",
    SOP: "SOP",
    Steward: "Steward",
    Note: "Note",
    Attachment: "Photo / document",
  },

  governanceStressors: [
    "Single operator holds nearly all authority.",
    "Customer-facing portal must expose a narrow slice with no login trust.",
    "Money attached to most events, so reversal is a credit not a delete.",
  ],
};
