// Smart Quote Library — reusable trade task templates + intent recognition.
// Frontend-only knowledge base. Wording is "suggested / trade reference
// guidance / user-reviewed" — never "certified" or "guaranteed compliant".

export const LIBRARY_CATEGORIES = [
  "Roofing",
  "Guttering & Downpipes",
  "Drainage",
  "General Maintenance",
  "Carpentry",
  "Doors & Hardware",
  "Decking",
  "Plasterboard / Framing",
  "Pressure Washing",
  "Bathroom / Kitchen / Laundry Fit-Offs",
  "Inspections & Diagnostics",
  "Emergency Temporary Works",
  "Design / Consultation",
  "Other",
] as const;
export type LibraryCategory = (typeof LIBRARY_CATEGORIES)[number];

export const INTENT_TAGS = [
  "leak diagnosis",
  "roof repair",
  "tile replacement",
  "temporary waterproofing",
  "gutter cleaning",
  "downpipe replacement",
  "blocked stormwater",
  "fascia repair",
  "plasterboard installation",
  "timber battening",
  "screen door installation",
  "pressure washing",
  "deck repair",
  "bathroom fit-off",
  "inspection",
  "framing",
  "gutter guard",
] as const;
export type IntentTag = (typeof INTENT_TAGS)[number];

export type PriceTier = { label: "Bronze" | "Silver" | "Gold"; price: number; note?: string };

export type LibraryTemplate = {
  id: string;
  name: string;
  category: LibraryCategory;
  keywords: string[]; // intent triggers / synonyms
  intentTags: IntentTag[];
  clientDescription: string;
  detailedScope: string;
  inclusions: string[];
  exclusions: string[];
  materialsAssumptions: string;
  accessRequirements: string;
  siteConditions: string;
  preparationSteps: string[];
  sopSteps: string[];
  qcChecklist: string[];
  safetyNotes: string[];
  warrantyNotes: string;
  limitations: string;
  optionalAddOns: string[];
  priceTiers: PriceTier[];
  labourHours: { low: number; high: number };
  skillLevel: "Apprentice" | "Tradesperson" | "Senior tradesperson";
  toolsRequired: string[];
  materialsList: string[];
  internalNotes: string;
  customerEducationNotes: string;
  active: boolean;
  version: number;
  updatedAt: number;
};

const t = (partial: Partial<LibraryTemplate> & Pick<LibraryTemplate, "id" | "name" | "category" | "keywords">): LibraryTemplate => ({
  intentTags: [],
  clientDescription: "",
  detailedScope: "",
  inclusions: [],
  exclusions: [],
  materialsAssumptions: "",
  accessRequirements: "Standard ground or ladder access. Site to be reasonably clear on arrival.",
  siteConditions: "Dry weather preferred. Notify if site has special hazards (asbestos, brittle roof, livestock).",
  preparationSteps: [],
  sopSteps: [],
  qcChecklist: [],
  safetyNotes: ["PPE worn at all times.", "Working-at-heights controls per site assessment.", "Isolate or guard public areas if applicable."],
  warrantyNotes: "12-month workmanship warranty on labour. Materials per manufacturer's stated warranty.",
  limitations: "Excludes pre-existing defects not identified in writing. Hidden damage discovered during work will be raised as a variation.",
  optionalAddOns: [],
  priceTiers: [],
  labourHours: { low: 1, high: 3 },
  skillLevel: "Tradesperson",
  toolsRequired: [],
  materialsList: [],
  internalNotes: "",
  customerEducationNotes: "",
  active: true,
  version: 1,
  updatedAt: Date.now(),
  ...partial,
});

export const SEED_LIBRARY: LibraryTemplate[] = [
  t({
    id: "lib-roof-inspection",
    name: "Roof Inspection & Leak Diagnosis",
    category: "Inspections & Diagnostics",
    keywords: ["roof inspection", "leak inspection", "roof leak", "water coming through", "ceiling stain", "roof diagnosis"],
    intentTags: ["leak diagnosis", "inspection"],
    clientDescription: "On-site inspection of the roof, ceiling cavity (where accessible), gutters and flashings to identify the source of a suspected leak. Includes a written summary and recommended next steps.",
    detailedScope: "Visual external roof inspection, internal cavity check where safe, moisture indicators around flashings, valleys, penetrations and ridge lines. Photo evidence captured.",
    inclusions: ["External roof walk / ladder inspection", "Internal ceiling cavity check where safely accessible", "Photo report with findings", "Verbal walk-through with the customer", "Written recommendation"],
    exclusions: ["Any repair works", "Thermal imaging or moisture meter mapping", "Removal of stored items in roof space"],
    materialsAssumptions: "No materials supplied as part of inspection.",
    preparationSteps: ["Confirm safe access", "Check weather window"],
    sopSteps: [
      "Customer briefing — confirm symptoms, history, recent weather.",
      "External walk: ridges, valleys, flashings, penetrations, gutters.",
      "Internal: ceiling cavity if safely accessible, look for staining, daylight, damp insulation.",
      "Photograph each finding with reference points.",
      "Summarise findings and recommended repair options (Bronze/Silver/Gold).",
    ],
    qcChecklist: ["All four roof aspects photographed", "Each finding logged with location reference", "Customer copy of report sent within 24h"],
    safetyNotes: ["Harness or ladder controls per site assessment.", "Do not walk brittle or fragile roofs.", "Two-person rule for high-pitch roofs."],
    warrantyNotes: "Inspection is a point-in-time observation. Not a structural certification.",
    limitations: "Cannot guarantee detection of intermittent or concealed defects. Further investigation may be required.",
    optionalAddOns: ["Drone overhead capture", "Moisture meter scan", "Cavity light + camera scope"],
    priceTiers: [
      { label: "Bronze", price: 280, note: "Visual external + verbal report" },
      { label: "Silver", price: 420, note: "Visual + cavity + written photo report" },
      { label: "Gold", price: 680, note: "Full inspection + moisture scan + drone overview" },
    ],
    labourHours: { low: 1, high: 2.5 },
    toolsRequired: ["Ladder", "Harness kit", "Camera/phone", "Torch"],
    customerEducationNotes: "Most tiled roof leaks trace back to flashings, valleys or cracked tiles rather than the field of the roof.",
  }),
  t({
    id: "lib-tiled-leak-repair",
    name: "Tiled Roof Leak Repair",
    category: "Roofing",
    keywords: ["leak roof tile", "roof leak", "water coming through tiled roof", "cracked tile", "tile leak", "bedding pointing"],
    intentTags: ["roof repair", "tile replacement", "leak diagnosis"],
    clientDescription: "Targeted repair of leaks on a tiled roof. Includes replacement of cracked tiles, re-bedding or re-pointing of ridge caps, and minor flashing rectification at the identified leak point.",
    inclusions: ["Replace up to 6 cracked tiles", "Re-point up to 3 lineal metres of ridge cap", "Local flashing dress / sealant top-up", "Site clean and tile disposal"],
    exclusions: ["Full ridge re-bedding", "Valley iron replacement", "Internal ceiling repair or repaint", "Roof restoration"],
    materialsAssumptions: "Matching tiles assumed available. Premium colours may incur supply lead time.",
    sopSteps: [
      "Confirm leak source from inspection report.",
      "Lay crawl boards / use harness anchor.",
      "Lift surrounding tiles, replace damaged tiles, re-seat.",
      "Re-point ridge with flexible pointing compound over fresh bed if required.",
      "Flood test affected area with controlled hose.",
      "Photograph before/after.",
    ],
    qcChecklist: ["No loose tiles within 1m radius", "Pointing colour-matched", "Flood test passes 5 minutes without ingress", "Customer sign-off photo sent"],
    warrantyNotes: "12-month workmanship warranty on the repaired area only. Does not warrant other roof areas not inspected as part of this scope.",
    optionalAddOns: ["Whole-roof health check", "Gutter clean while on site", "Internal ceiling patch (by plasterer)"],
    priceTiers: [
      { label: "Bronze", price: 480, note: "Up to 3 tiles, no pointing" },
      { label: "Silver", price: 850, note: "Up to 6 tiles + 3m re-point" },
      { label: "Gold", price: 1450, note: "Up to 12 tiles + 6m re-point + flashing dress" },
    ],
    labourHours: { low: 2, high: 5 },
    toolsRequired: ["Trowel", "Pointing compound", "Tile cutter", "Sealant gun", "Harness"],
    materialsList: ["Replacement tiles", "Flexible pointing", "Bedding mortar", "Roof & gutter silicone"],
  }),
  t({
    id: "lib-temp-waterproofing",
    name: "Temporary Emergency Roof Waterproofing",
    category: "Emergency Temporary Works",
    keywords: ["emergency leak", "tarp roof", "storm damage", "temporary waterproofing", "active leak"],
    intentTags: ["temporary waterproofing", "leak diagnosis"],
    clientDescription: "Short-term protective covering to stop active water ingress until a permanent repair can be scheduled.",
    inclusions: ["Heavy-duty tarp or temporary membrane", "Secure fixings / sandbags", "Internal protection of immediate area", "Follow-up quote for permanent repair"],
    exclusions: ["Permanent repair", "Removal of tarp (typically billed when permanent works booked)", "Internal water damage rectification"],
    sopSteps: [
      "Make-safe priority: stop water entering living space.",
      "Apply temporary cover with overlap to dry roof either side of leak.",
      "Secure with weighted edges, not nails into sound tiles.",
      "Photograph install for handover.",
    ],
    qcChecklist: ["Tarp overlaps leak source by ≥300mm each side", "Edges restrained against forecast wind", "Customer briefed on temporary nature"],
    warrantyNotes: "Temporary works only. Effective up to ~14 days subject to weather. Not a warranted repair.",
    limitations: "Temporary covers can move in high winds. Customer should monitor and call us if disturbed.",
    priceTiers: [
      { label: "Bronze", price: 380, note: "Small targeted patch" },
      { label: "Silver", price: 650, note: "Up to 12 m² cover" },
      { label: "Gold", price: 1100, note: "Large multi-area cover + after-hours" },
    ],
    labourHours: { low: 1, high: 3 },
    materialsList: ["Heavy-duty tarp", "Sandbags", "Self-adhesive flashing tape", "Battens"],
  }),
  t({
    id: "lib-gutter-clean",
    name: "Gutter Cleaning",
    category: "Guttering & Downpipes",
    keywords: ["gutter clean", "clean gutters", "leaves in gutter", "gutters full"],
    intentTags: ["gutter cleaning"],
    clientDescription: "Hand-clearing of debris from gutters, flush-test of downpipes, and tidy-up of debris on the ground.",
    inclusions: ["Hand clear of all accessible gutters", "Flush each downpipe with hose", "Visual check of brackets, joins and rust", "Bag and remove debris"],
    exclusions: ["Repair of damaged gutter sections", "Clearing of underground stormwater"],
    sopSteps: ["Lay drop sheets at downpipe outlets.", "Hand-scoop debris into bag.", "Hose flush each outlet, observe flow at ground.", "Note any issues with photos."],
    qcChecklist: ["No standing water in gutters", "All downpipes free-flowing", "Ground area left tidy"],
    warrantyNotes: "Service is a point-in-time clean. New debris from trees can re-block within weeks.",
    optionalAddOns: ["Gutter guard installation", "Downpipe replacement", "Roof check while on ladders"],
    priceTiers: [
      { label: "Bronze", price: 280, note: "Single storey, up to 30 lin/m" },
      { label: "Silver", price: 480, note: "Single storey, up to 60 lin/m + flush" },
      { label: "Gold", price: 780, note: "Double storey or heavily blocked" },
    ],
    labourHours: { low: 1, high: 3 },
    toolsRequired: ["Ladder", "Gloves", "Scoop", "Hose"],
  }),
  t({
    id: "lib-downpipe-flush",
    name: "Downpipe Flush / Unblock",
    category: "Drainage",
    keywords: ["downpipe blocked", "blocked downpipe", "water overflowing gutter", "stormwater blocked"],
    intentTags: ["blocked stormwater"],
    clientDescription: "Diagnosis and clearing of a blocked downpipe or stormwater outlet using rods, water flush, and visual inspection.",
    inclusions: ["Inspect downpipe top and bottom", "Hose flush and rod where required", "Re-test flow"],
    exclusions: ["Excavation", "Underground drain repair", "CCTV drain survey"],
    sopSteps: ["Identify suspected blockage location.", "Flush from top with hose.", "Rod from base if no flow.", "Re-test, photograph result."],
    qcChecklist: ["Free flow observed for 60 seconds", "No leaks at joins post-test"],
    priceTiers: [
      { label: "Bronze", price: 220, note: "Single downpipe" },
      { label: "Silver", price: 380, note: "Up to 3 downpipes + inspection" },
      { label: "Gold", price: 620, note: "Full system + outlet check" },
    ],
    optionalAddOns: ["Leaf catchment upgrade", "Gutter guard", "Stormwater outlet inspection"],
  }),
  t({
    id: "lib-downpipe-replace",
    name: "Downpipe Replacement",
    category: "Guttering & Downpipes",
    keywords: ["replace downpipe", "new downpipe", "rusted downpipe", "broken downpipe"],
    intentTags: ["downpipe replacement"],
    clientDescription: "Removal of an existing downpipe and supply/install of a new Colorbond or PVC downpipe to match.",
    inclusions: ["Remove old downpipe", "Supply new downpipe in matched colour/profile", "Brackets and offsets as needed", "Connect to existing stormwater outlet"],
    exclusions: ["Underground stormwater modifications", "Painting"],
    sopSteps: ["Measure run and offsets.", "Remove old pipe, dispose responsibly.", "Install new with min 2 brackets per storey.", "Test flow."],
    qcChecklist: ["Plumb and aligned with gutter outlet", "Brackets secure to substrate", "Water test passes"],
    priceTiers: [
      { label: "Bronze", price: 320, note: "Single storey, like-for-like" },
      { label: "Silver", price: 520, note: "Double storey or colour-matched Colorbond" },
      { label: "Gold", price: 850, note: "Heritage / feature spec + relocate outlet" },
    ],
    materialsList: ["Downpipe (Colorbond or PVC)", "Brackets", "Pop rivets / screws", "Silicone"],
  }),
  t({
    id: "lib-gutter-guard",
    name: "Gutter Guard Installation",
    category: "Guttering & Downpipes",
    keywords: ["gutter guard", "install gutter guard", "leaf guard", "leaf catchment"],
    intentTags: ["gutter guard"],
    clientDescription: "Supply and installation of mesh gutter guard sized to roof profile, reducing leaf and debris build-up.",
    inclusions: ["Site measure", "Supply approved mesh in selected colour", "Install with profile-appropriate fixings", "Site clean"],
    exclusions: ["Gutter repair or replacement", "Ember-rated upgrade unless quoted"],
    warrantyNotes: "Workmanship warranty 12 months. Mesh per manufacturer's stated warranty.",
    priceTiers: [
      { label: "Bronze", price: 38, note: "per lin/m — economy mesh" },
      { label: "Silver", price: 55, note: "per lin/m — quality mesh + valleys" },
      { label: "Gold", price: 78, note: "per lin/m — ember-rated upgrade" },
    ],
  }),
  t({
    id: "lib-fascia",
    name: "Fascia Repair / Replacement",
    category: "Carpentry",
    keywords: ["replace fascia", "fascia repair", "rotten fascia", "fascia board"],
    intentTags: ["fascia repair"],
    clientDescription: "Replacement of damaged or rotten fascia board sections, with paint or Colorbond cap finish.",
    inclusions: ["Remove damaged fascia", "Supply matching timber or Colorbond cap", "Re-fix gutter brackets as needed", "Prime ready for paint (timber)"],
    exclusions: ["Full repaint", "Soffit / eaves lining replacement"],
    sopSteps: ["Remove gutter section.", "Cut out damaged fascia.", "Splice or replace, fix to rafter ends.", "Re-hang gutter, check fall."],
    qcChecklist: ["Gutter fall preserved", "Fixings hidden / countersunk", "Primed surface ready for paint"],
    priceTiers: [
      { label: "Bronze", price: 380, note: "Single 3m section" },
      { label: "Silver", price: 780, note: "Up to 9m, primed" },
      { label: "Gold", price: 1450, note: "Full elevation + Colorbond cap" },
    ],
  }),
  t({
    id: "lib-garage-framing",
    name: "Garage Wall Framing & Sheeting",
    category: "Plasterboard / Framing",
    keywords: ["garage wall", "batten wall", "sheet garage", "gyprock frame", "frame out garage"],
    intentTags: ["framing", "plasterboard installation"],
    clientDescription: "Construction of internal wall framing within a garage and installation of plasterboard ready for paint.",
    inclusions: ["Site measure & layout", "Supply and install timber or steel studs", "Install 10mm or 13mm plasterboard", "Basic flush set 3 coats", "Site tidy"],
    exclusions: ["Painting", "Electrical / data rough-in (coordinated separately)", "Cornice unless specified"],
    sopSteps: [
      "Mark out wall lines with chalk line.",
      "Fix top/bottom plates to slab and ceiling structure.",
      "Stud at 450mm or 600mm centres per spec.",
      "Install noggings, then sheet plasterboard.",
      "Flush set: tape, base, top, sand.",
    ],
    qcChecklist: ["Walls plumb within 3mm/2400", "No drummy sheets", "Flush set free of visible joins under raking light"],
    priceTiers: [
      { label: "Bronze", price: 220, note: "per m² — frame + sheet, base set" },
      { label: "Silver", price: 285, note: "per m² — frame + sheet + level 4 set" },
      { label: "Gold", price: 360, note: "per m² — steel studs + insulation + level 5 set" },
    ],
    optionalAddOns: ["R2.0 wall insulation", "Acoustic sheet upgrade", "Cornice install"],
  }),
  t({
    id: "lib-batten",
    name: "Timber Batten / Button Installation",
    category: "Carpentry",
    keywords: ["timber batten", "batten wall", "button install", "batten ceiling", "feature batten"],
    intentTags: ["timber battening"],
    clientDescription: "Installation of timber battens to walls or ceilings as a feature or as a substrate for sheeting.",
    inclusions: ["Layout marking", "Supply battens (species to spec)", "Fix at consistent spacing", "Site clean"],
    exclusions: ["Stain or paint finish", "Substrate repair"],
    qcChecklist: ["Consistent spacing within 2mm", "Battens straight, no twist > 3mm", "Fixings concealed or consistent"],
    priceTiers: [
      { label: "Bronze", price: 95, note: "per m² — standard pine" },
      { label: "Silver", price: 145, note: "per m² — Tas oak / DAR" },
      { label: "Gold", price: 220, note: "per m² — hardwood with stain prep" },
    ],
  }),
  t({
    id: "lib-plasterboard",
    name: "Plasterboard Installation",
    category: "Plasterboard / Framing",
    keywords: ["plasterboard", "gyprock", "drywall", "wall sheet"],
    intentTags: ["plasterboard installation"],
    clientDescription: "Supply and install of standard or specialty plasterboard, with flush-set finish ready for paint.",
    inclusions: ["Supply 10/13mm plasterboard", "Fix to studs at recommended centres", "Tape, base, top, sand"],
    exclusions: ["Painting", "Cornice unless specified"],
    priceTiers: [
      { label: "Bronze", price: 65, note: "per m² — fix only" },
      { label: "Silver", price: 95, note: "per m² — fix + level 4 set" },
      { label: "Gold", price: 130, note: "per m² — fix + level 5 + wet area sheet" },
    ],
  }),
  t({
    id: "lib-screen-door",
    name: "Screen Door Installation",
    category: "Doors & Hardware",
    keywords: ["screen door", "install screen door", "fly screen door", "security door"],
    intentTags: ["screen door installation"],
    clientDescription: "Supply and installation of a screen or security door to an existing opening, including handing and hardware.",
    inclusions: ["Site measure", "Supply screen/security door in chosen colour", "Install hinges, latch, closer", "Remove and dispose of old door"],
    exclusions: ["Frame repair", "Painting"],
    qcChecklist: ["Door closes and latches without forcing", "Even reveal around frame", "No daylight gaps at closer"],
    priceTiers: [
      { label: "Bronze", price: 420, note: "Standard fly screen door" },
      { label: "Silver", price: 720, note: "Mid-spec security door" },
      { label: "Gold", price: 1280, note: "Premium / triple-lock security door" },
    ],
  }),
  t({
    id: "lib-pressure-wash",
    name: "Pressure Washing",
    category: "Pressure Washing",
    keywords: ["pressure wash", "pressure clean", "wash driveway", "clean paths", "high pressure clean"],
    intentTags: ["pressure washing"],
    clientDescription: "High-pressure cleaning of driveways, paths, paving or external walls to remove dirt, moss and surface stains.",
    inclusions: ["Pre-treat where required", "Pressure clean", "Rinse area"],
    exclusions: ["Sealer application", "Crack repair", "Repaint"],
    sopSteps: ["Mask delicate areas.", "Pre-treat moss with biocide if required.", "Clean using surface cleaner attachment for even result.", "Rinse and inspect."],
    priceTiers: [
      { label: "Bronze", price: 6, note: "per m² — driveway" },
      { label: "Silver", price: 9, note: "per m² — driveway + paths + biocide" },
      { label: "Gold", price: 14, note: "per m² — full property exterior" },
    ],
  }),
  t({
    id: "lib-deck-repair",
    name: "Decking Repair",
    category: "Decking",
    keywords: ["deck repair", "loose deck board", "rotten deck", "fix deck"],
    intentTags: ["deck repair"],
    clientDescription: "Inspection and repair of damaged or loose decking boards. Includes targeted board replacement and re-fixing.",
    inclusions: ["Replace up to 6 boards (matching profile)", "Re-fix loose boards", "Punch and refasten exposed nails"],
    exclusions: ["Full deck stain or oil", "Joist replacement (variation if found)"],
    qcChecklist: ["No movement underfoot", "Consistent board spacing", "All fixings flush"],
    priceTiers: [
      { label: "Bronze", price: 380, note: "Up to 3 boards" },
      { label: "Silver", price: 720, note: "Up to 6 boards + tighten" },
      { label: "Gold", price: 1450, note: "Up to 12 boards + sand + oil" },
    ],
  }),
  t({
    id: "lib-bath-vanity",
    name: "Bathroom Vanity Fit-Off",
    category: "Bathroom / Kitchen / Laundry Fit-Offs",
    keywords: ["vanity install", "bathroom vanity fit off", "install vanity", "vanity fit-off"],
    intentTags: ["bathroom fit-off"],
    clientDescription: "Installation of a new vanity unit, mixer tap and basin waste, connected to existing services.",
    inclusions: ["Position and secure vanity", "Install mixer and pop-up waste", "Connect to existing rough-in", "Silicone seal to wall and floor"],
    exclusions: ["Plumbing rough-in relocation", "Tiling or wall repair", "Electrical works"],
    qcChecklist: ["No leaks under pressure for 10 minutes", "Vanity level within 2mm", "Silicone bead neat and continuous"],
    priceTiers: [
      { label: "Bronze", price: 420, note: "Wall-hung vanity, like-for-like" },
      { label: "Silver", price: 680, note: "Floor vanity + mixer install" },
      { label: "Gold", price: 1180, note: "Custom vanity + stone top + complex waste" },
    ],
  }),
];

// ---------- Intent matching ----------

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();

const tokenize = (s: string) => norm(s).split(" ").filter(Boolean);

export type LibraryMatch = {
  template: LibraryTemplate;
  score: number; // 0-1
  confidence: "high" | "medium" | "low";
  matchedKeywords: string[];
};

export function suggestTemplates(input: string, templates: LibraryTemplate[], limit = 4): LibraryMatch[] {
  const q = norm(input);
  if (q.length < 2) return [];
  const qTokens = new Set(tokenize(input));

  const matches: LibraryMatch[] = templates
    .filter((t) => t.active)
    .map((tpl) => {
      const matched: string[] = [];
      let score = 0;
      for (const kw of tpl.keywords) {
        const k = norm(kw);
        if (!k) continue;
        if (q.includes(k)) { score += 1; matched.push(kw); continue; }
        // token overlap
        const kTokens = tokenize(kw);
        const overlap = kTokens.filter((tk) => qTokens.has(tk)).length;
        if (overlap > 0 && overlap >= Math.ceil(kTokens.length / 2)) {
          score += 0.4 * (overlap / kTokens.length);
          matched.push(kw);
        }
      }
      // name token bonus
      const nameTokens = tokenize(tpl.name);
      const nameOverlap = nameTokens.filter((tk) => qTokens.has(tk)).length;
      if (nameOverlap > 0) score += 0.3 * (nameOverlap / nameTokens.length);

      const norm01 = Math.min(1, score / 1.5);
      const confidence: LibraryMatch["confidence"] = norm01 >= 0.7 ? "high" : norm01 >= 0.35 ? "medium" : "low";
      return { template: tpl, score: norm01, confidence, matchedKeywords: Array.from(new Set(matched)) };
    })
    .filter((m) => m.score > 0.15)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);

  return matches;
}
