import type { IpArchiveItem } from "../types";

export const MOCK_IP_ARCHIVE: IpArchiveItem[] = [
  {
    id: "ip-001",
    title: "Modular Wall Screeding Rail Jig",
    category: "Tool & Product Invention",
    summary:
      "A track-saw/CNC-style modular rail system that allows a large stainless trowel or screed blade to slide across a wall in one controlled pass for Venetian plaster, skim coating, render, microcement, or Level 5 finish applications.",
    description:
      "The system consists of an adjustable wall-mounted rail track (similar to a track-saw guide) with a carriage that carries a large stainless trowel or screed blade. The rails clamp to the wall via suction or adjustable brackets, and the carriage glides across in a single controlled pass, leaving a perfectly flat, even coat. Interchangeable blade profiles allow for different finish types — from tight skim coats to textured renders. Designed for both residential and commercial sites where wall flatness is critical.",
    problemSolved:
      "Reduces the skill barrier for achieving premium wall finishes. Improves flatness consistency and speed on large wall areas. Could become a saleable trade tool product for plasterers, renderers, and microcement applicators.",
    commercialValue:
      "High. Target market: specialist finish trades across Australia. Potential for direct tool sales ($800–1,500/unit), licensing to tool manufacturers, or white-label for European markets. If paired with a consumable blade subscription, recurring revenue possible.",
    requiredResources:
      "CAD designer or industrial designer for prototyping; stainless steel fabricator; CNC machinist for carriage components; 3–4 prototype iterations; patent search and provisional patent filing (~$3–5k); testing on live job sites (2–3 months).",
    status: "Raw Idea",
    priority: "Company-Changing",
    reviewDate: "2030-06-01",
    tags: ["plastering", "rendering", "microcement", "tool-design", "export-potential"],
    relatedServices: ["Restoration", "Maintenance"],
    notes:
      "First discussed after a large Venetian plaster job where wall flatness was the main pain point. A UK company (Plastertools) has something vaguely similar but not modular or rail-based. Consider speaking to Ben at Stratco about sheet-metal fabrication partners.",
    attachments: [],
    createdAt: "2025-05-28T00:00:00Z",
    updatedAt: "2025-05-28T00:00:00Z",
  },
  {
    id: "ip-002",
    title: "Cellular DBMS — Living Business Organism",
    category: "Business Systems",
    summary:
      "A modular data architecture where every business entity (customers, jobs, quotes, vendors) behaves like a 'cell' with lifecycle metadata, relationship links, and automated status flows.",
    description:
      "Instead of traditional relational tables, each business entity is modelled as a 'cell' — a self-contained unit with metadata, status, relationships, and event history. Cells can spawn child cells, link to other cells, and carry context across the system. The architecture enables automation, audit trails, and future AI-driven decision making without refactoring the entire schema.",
    problemSolved:
      "Prevents the brittle, tightly-coupled database designs that slow down trade business software evolution. Makes the business 'data-living' — every entity knows its own state and connections.",
    commercialValue:
      "Strategic. Enables rapid feature development, reduces technical debt, and positions the company to white-label the system to other trade businesses.",
    requiredResources:
      "Senior database architect; 2–3 months of schema design and migration planning; Supabase or PostgreSQL backend; testing on real job/quote flows.",
    status: "Worth Prototyping",
    priority: "High",
    reviewDate: "2025-12-01",
    tags: ["architecture", "database", "automation", "scalability"],
    relatedServices: ["Inspections", "Maintenance"],
    notes: "Scaffold already started in the codebase under src/modules/cellular-dbms/.",
    attachments: [],
    createdAt: "2025-05-20T00:00:00Z",
    updatedAt: "2025-05-20T00:00:00Z",
  },
  {
    id: "ip-003",
    title: "Trade Licensing & Franchise System",
    category: "Brand Expansion",
    summary:
      "A packaged business-in-a-box model: Home Trades Co systems, branding, quote templates, SOPs, and supplier relationships licensed to independent operators in new regions.",
    description:
      "After 3–5 years of refining the internal operating system, package the entire stack — quote engine, SOP library, supplier hub, customer portal, and brand assets — into a licensable franchise or white-label model. Target independent tradespeople in regional Queensland, Victoria, and eventually NZ.",
    problemSolved:
      "Scales the brand and revenue without directly employing more tradespeople. Creates recurring licensing income and expands market presence.",
    commercialValue:
      "Very high. Franchise fees ($15–30k initial + monthly royalties). Scales to 10+ territories without proportional overhead increase.",
    requiredResources:
      "Legal framework for licensing agreements; brand style guide and asset pack; training program development; pilot licensee (1 region); 12–18 months runway.",
    status: "Needs Research",
    priority: "Company-Changing",
    reviewDate: "2028-01-01",
    tags: ["franchise", "licensing", "brand", "expansion"],
    relatedServices: ["Roofing", "Guttering", "Carpentry"],
    notes: "Speak to a franchise lawyer before investing in brand pack. Jim's Group model is the benchmark.",
    attachments: [],
    createdAt: "2025-04-15T00:00:00Z",
    updatedAt: "2025-04-15T00:00:00Z",
  },
  {
    id: "ip-004",
    title: "Interactive Quote Portal for Customers",
    category: "Client Experience",
    summary:
      "A branded customer portal where clients can view their quote breakdown, see SOP photos, approve variations, and pay deposits in one place.",
    description:
      "Replace PDF quotes with a living web portal. Customers log in to see itemised pricing, before/after inspiration photos, live job status, and one-click approval + deposit payment. Reduces back-and-forth emails and increases conversion rates.",
    problemSolved:
      "Customers don't read long PDFs. Portal increases trust, transparency, and speed-to-yes. Reduces admin time chasing approvals.",
    commercialValue:
      "Medium-high. Direct revenue impact via faster approvals and higher conversion. Also a competitive differentiator in the trades market.",
    requiredResources:
      "Frontend developer (2–3 weeks); Stripe integration for deposits; photo upload pipeline; auth system (already in place via Supabase).",
    status: "Future Product",
    priority: "High",
    reviewDate: "2025-09-01",
    tags: ["portal", "customer-experience", "quotes", "payments"],
    relatedServices: ["Roofing", "Guttering", "Carpentry", "Restoration"],
    notes: "Customer portal scaffold already exists at /portal/$customerId. Needs polish and quote-specific views.",
    attachments: [],
    createdAt: "2025-03-10T00:00:00Z",
    updatedAt: "2025-05-01T00:00:00Z",
  },
  {
    id: "ip-005",
    title: "AI-Powered Material List Generator",
    category: "Business Systems",
    summary:
      "An AI assistant that reads job photos, scope notes, and service selections to auto-generate a detailed materials list with estimated quantities and supplier links.",
    description:
      "Tradesperson uploads job photos and selects the service type. The AI analyses the images, cross-references the SOP library, and generates a detailed materials list with quantities, recommended suppliers, and estimated costs. Integrates directly into the Supplier Hub wishlist.",
    problemSolved:
      "Eliminates the tedious, error-prone process of manual material take-offs. Reduces site visits and forgotten items.",
    commercialValue:
      "Medium. Time savings per job (~30–60 min). Reduces return trips to suppliers. Could be packaged as a standalone SaaS feature.",
    requiredResources:
      "AI vision model access (Gemini / GPT-4V); prompt engineering; integration with Supplier Hub wishlist engine; 4–6 weeks development.",
    status: "Raw Idea",
    priority: "Medium",
    reviewDate: "2026-01-01",
    tags: ["ai", "materials", "automation", "supplier-hub"],
    relatedServices: ["Roofing", "Guttering", "Carpentry", "Drainage"],
    notes: "Placeholder UI already exists in Supplier Hub under AI Assistant tab.",
    attachments: [],
    createdAt: "2025-05-15T00:00:00Z",
    updatedAt: "2025-05-15T00:00:00Z",
  },
];
