// Template Library — bulk seed of reusable, trade-specific content.
//
// Five sets surfaced through /more/template-library:
//   • QUOTE_TEMPLATES         — 50 short quote scopes (name + summary + inclusions)
//   • FOLLOWUP_TEMPLATES      — 50 customer/lead follow-up message bodies
//   • VARIATION_TEMPLATES     — 20 quote variation snippets for mid-job changes
//   • INSPECTION_REPORTS      — structured inspection report skeletons
//   • DEPOSIT_REQUESTS        — deposit request copy in multiple tones
//
// Frontend-only. No DB writes. Variables use {{handlebars}} so existing
// message tooling can interpolate them.

export type QuoteTemplate = {
  id: string;
  name: string;
  category: string;
  summary: string;          // 1-2 sentence customer-facing scope
  inclusions: string[];
  exclusions: string[];
  estimateHours: { low: number; high: number };
  priceFrom?: number;       // AUD indicative
  tags: string[];
};

export type FollowupTemplate = {
  id: string;
  title: string;
  stage:
    | "lead"
    | "quote-sent"
    | "quote-cold"
    | "post-job"
    | "review"
    | "maintenance"
    | "win-back";
  channel: "sms" | "email" | "either";
  body: string;
};

export type VariationTemplate = {
  id: string;
  title: string;
  trigger: string;          // why this variation is raised
  body: string;             // copy to send / record
  pricingHint: string;
};

export type InspectionReportTemplate = {
  id: string;
  name: string;
  scope: string;
  sections: { heading: string; checks: string[] }[];
  recommendationsBlock: string;
};

export type DepositRequestTemplate = {
  id: string;
  title: string;
  tone: "warm" | "formal" | "brief" | "urgent" | "premium";
  channel: "sms" | "email" | "either";
  body: string;
};

/* ──────────────────────────────────────────────────────────────────────────
 * 50 QUOTE TEMPLATES
 * ────────────────────────────────────────────────────────────────────────── */

const q = (
  id: string,
  name: string,
  category: string,
  summary: string,
  inclusions: string[],
  exclusions: string[] = ["Pre-existing structural damage", "Permits or council approvals"],
  estimateHours: { low: number; high: number } = { low: 2, high: 5 },
  priceFrom?: number,
  tags: string[] = [],
): QuoteTemplate => ({ id, name, category, summary, inclusions, exclusions, estimateHours, priceFrom, tags });

export const QUOTE_TEMPLATES: QuoteTemplate[] = [
  q("qt-001", "Tiled roof leak repair", "Roofing", "Targeted repair at the identified leak point including cracked tile replacement and local re-pointing.", ["Replace up to 6 cracked tiles", "Re-point up to 3m of ridge cap", "Local flashing dress", "Site clean & disposal"], ["Full ridge re-bed", "Internal repaint"], { low: 2, high: 5 }, 850, ["roof", "leak", "repair"]),
  q("qt-002", "Full ridge re-bed & point", "Roofing", "Complete ridge cap removal, re-bed in mortar and flexible pointing for a long-life finish.", ["Strip existing pointing", "Re-bed ridges in mortar", "Flexible pointing colour-matched", "Final wash-down"], [], { low: 8, high: 16 }, 2400, ["roof", "ridge", "restoration"]),
  q("qt-003", "Roof restoration — concrete tile", "Roofing", "End-to-end restoration: clean, re-bed, prime, two-coat membrane.", ["High-pressure clean", "Re-bed/point ridges", "Tile primer", "Two coats roof membrane", "Gutter clean"], ["Replacement of broken battens", "Asbestos removal"], { low: 24, high: 48 }, 6500, ["roof", "restoration"]),
  q("qt-004", "Metal roof leak repair", "Roofing", "Identify and seal leaks on Colorbond / Zincalume roofing using compatible sealants and flashings.", ["Inspect & locate leak", "Replace failed screws & washers", "Re-flash penetrations", "Sealant top-up"], ["Sheet replacement"], { low: 2, high: 6 }, 780, ["roof", "metal", "leak"]),
  q("qt-005", "Whirlybird supply & install", "Roofing", "Supply and install a roof ventilator to improve roof-space airflow.", ["1 × whirlybird vent", "Flashing & sealant", "Cut-in & weatherproof"], [], { low: 1, high: 2 }, 320, ["roof", "ventilation"]),
  q("qt-006", "Skylight reseal", "Roofing", "Strip and re-seal an existing skylight to address perimeter leaks.", ["Strip old sealant", "Clean substrate", "Apply roof-grade flashing tape & sealant"], ["Replacement unit"], { low: 2, high: 4 }, 520, ["skylight", "leak"]),
  q("qt-007", "Gutter clean — single storey", "Guttering & Downpipes", "Hand-clean of all gutters and downpipe checks for a single-storey home.", ["Hand clean all gutters", "Bag & remove debris", "Flush downpipes", "Photo report"], [], { low: 1, high: 3 }, 280, ["gutter", "maintenance"]),
  q("qt-008", "Gutter clean — double storey", "Guttering & Downpipes", "Hand-clean of all gutters including double-storey access controls.", ["Harness/EWP access", "Hand clean gutters", "Flush downpipes", "Photo report"], [], { low: 3, high: 6 }, 540, ["gutter", "maintenance"]),
  q("qt-009", "Gutter guard install — mesh", "Guttering & Downpipes", "Supply & install aluminium ember mesh gutter guard.", ["Aluminium mesh", "Saddles/clips", "Trim & cap to match"], ["Replacement of rusted gutters"], { low: 6, high: 16 }, 2200, ["gutter", "guard", "bushfire"]),
  q("qt-010", "Replace section of gutter", "Guttering & Downpipes", "Cut-out and replace a damaged or rusted section of gutter.", ["Remove failed section", "Supply matching profile", "Re-hang & re-seal joins"], ["Full re-gutter"], { low: 3, high: 6 }, 680, ["gutter", "repair"]),
  q("qt-011", "Full re-gutter — single storey", "Guttering & Downpipes", "Strip existing gutters and install new Colorbond gutters throughout.", ["Strip & dispose existing", "New Colorbond gutters", "All brackets & end caps", "Re-connect downpipes"], [], { low: 14, high: 24 }, 3800, ["gutter", "replacement"]),
  q("qt-012", "Downpipe replacement", "Guttering & Downpipes", "Replace a single downpipe including bends and connection to stormwater.", ["1 × downpipe & bends", "Wall fixings", "Connection to existing stormwater"], ["Excavation of stormwater line"], { low: 1, high: 3 }, 320, ["downpipe"]),
  q("qt-013", "Stormwater unblock", "Drainage", "Clear blocked stormwater line using high-pressure water jet.", ["Locate access point", "Jet up to 15m of line", "Confirm flow"], ["Pipe replacement", "Camera inspection"], { low: 1, high: 3 }, 380, ["drainage", "blockage"]),
  q("qt-014", "Stormwater pit install", "Drainage", "Install a new inground stormwater pit at a low point with grate.", ["1 × poly pit & grate", "Connect to existing line", "Backfill & reinstate"], ["Major excavation > 600mm"], { low: 4, high: 8 }, 980, ["drainage"]),
  q("qt-015", "Fascia replacement — per section", "Carpentry", "Replace one bay of rotted timber fascia.", ["Remove old fascia", "New treated pine, primed", "Refit gutter brackets"], ["Repaint full elevation"], { low: 3, high: 6 }, 720, ["fascia", "carpentry"]),
  q("qt-016", "Eaves lining patch", "Carpentry", "Replace water-damaged eaves lining sheet and seal joins.", ["Remove damaged sheet", "Supply & fit new FC sheet", "Re-stop joins"], ["Painting"], { low: 2, high: 5 }, 540, ["eaves", "carpentry"]),
  q("qt-017", "Plasterboard ceiling patch", "Plasterboard / Framing", "Patch a damaged section of plasterboard ceiling to ready-for-paint finish.", ["Cut & remove damaged board", "Install matching board", "Set joins (3 coats)"], ["Paint finish", "Cornice replacement"], { low: 3, high: 6 }, 620, ["plaster", "ceiling"]),
  q("qt-018", "Cornice repair", "Plasterboard / Framing", "Replace a run of cracked or fallen cornice.", ["Remove failed cornice", "Install new 75mm cornice", "Set & sand"], ["Paint"], { low: 2, high: 5 }, 520, ["cornice", "plaster"]),
  q("qt-019", "Internal door rehang", "Doors & Hardware", "Re-hang an internal door including hinge adjustment and latch alignment.", ["Re-shim hinges", "Plane edges if needed", "Re-fit hardware"], ["New door supply"], { low: 1, high: 2 }, 220, ["door", "carpentry"]),
  q("qt-020", "Front entry door install", "Doors & Hardware", "Supply & install a new solid timber entry door with hardware.", ["Supply door & frame mods", "Install hinges & lock", "Weather seal"], ["Painting", "Security door"], { low: 4, high: 8 }, 1450, ["door", "entry"]),
  q("qt-021", "Security screen door install", "Doors & Hardware", "Supply & install a stainless mesh security screen door.", ["Measure & order door", "Install with security hinges & 3-point lock"], [], { low: 2, high: 4 }, 980, ["door", "security"]),
  q("qt-022", "Deck board replacement", "Decking", "Replace failed deck boards on existing substructure.", ["Remove failed boards", "Supply & fit hardwood boards", "Fasten with stainless screws"], ["Full deck rebuild", "Staining"], { low: 4, high: 10 }, 1250, ["deck", "carpentry"]),
  q("qt-023", "Deck rebuild — small (≤12m²)", "Decking", "Full demolition & rebuild of an existing small deck on existing footings.", ["Demolish & dispose", "New bearers, joists, boards", "Stainless fixings"], ["New footings", "Balustrade"], { low: 20, high: 40 }, 5800, ["deck", "rebuild"]),
  q("qt-024", "Deck oil & re-stain", "Decking", "Clean, sand and apply two coats of decking oil.", ["Pressure clean", "Light sand", "Two coats oil"], ["Repair of failed boards"], { low: 4, high: 10 }, 880, ["deck", "finish"]),
  q("qt-025", "Pressure wash — driveway", "Pressure Washing", "Hot-water pressure wash of standard concrete driveway.", ["Pre-treatment", "Pressure wash", "Site rinse"], ["Sealing"], { low: 2, high: 5 }, 380, ["clean", "exterior"]),
  q("qt-026", "Pressure wash — house exterior", "Pressure Washing", "Soft-wash of render/brick walls & eaves removing dirt and cobwebs.", ["Soft-wash detergent", "Low-pressure rinse", "Spot scrub"], ["Painting"], { low: 3, high: 8 }, 620, ["clean", "exterior"]),
  q("qt-027", "Roof wash — tile", "Pressure Washing", "Full roof pressure wash for tiled roofs.", ["High-pressure wash", "Gutter clean inclusive"], ["Roof restoration"], { low: 4, high: 8 }, 780, ["roof", "clean"]),
  q("qt-028", "Bathroom silicone reseal", "Bathroom / Kitchen / Laundry Fit-Offs", "Strip and renew silicone to wet areas in a single bathroom.", ["Strip existing silicone", "Mould treat", "Apply new neutral-cure silicone"], ["Re-grout"], { low: 2, high: 4 }, 380, ["bathroom", "waterproofing"]),
  q("qt-029", "Bathroom re-grout", "Bathroom / Kitchen / Laundry Fit-Offs", "Remove failed grout and re-grout floor/wall tiles in a single bathroom.", ["Rake out failed grout", "Re-grout & clean off", "Reseal silicone joints"], ["Tile replacement"], { low: 6, high: 12 }, 1450, ["bathroom", "grout"]),
  q("qt-030", "Vanity supply & install", "Bathroom / Kitchen / Laundry Fit-Offs", "Supply and install a 900mm wall-hung vanity with tap and basin.", ["Vanity unit", "Mixer tap", "Connect water & waste"], ["Tiling reinstatement"], { low: 3, high: 6 }, 1650, ["bathroom", "vanity"]),
  q("qt-031", "Toilet suite replacement", "Bathroom / Kitchen / Laundry Fit-Offs", "Remove existing & install new back-to-wall toilet suite.", ["Disconnect existing", "Install new pan & cistern", "Test for leaks"], ["Cistern in-wall"], { low: 2, high: 4 }, 980, ["bathroom", "plumbing-adj"]),
  q("qt-032", "Kitchen tap replacement", "Bathroom / Kitchen / Laundry Fit-Offs", "Replace a kitchen mixer tap on existing isolation valves.", ["Remove old tap", "Install supplied/new mixer", "Test"], [], { low: 1, high: 2 }, 280, ["kitchen", "tap"]),
  q("qt-033", "Laundry tub & cabinet", "Bathroom / Kitchen / Laundry Fit-Offs", "Supply & install 45L laundry tub & cabinet with bypass.", ["Tub & cabinet", "Mixer", "Connect water & waste"], [], { low: 3, high: 5 }, 1180, ["laundry"]),
  q("qt-034", "General maintenance — half day", "General Maintenance", "Block of 4 hours for a punch-list of minor jobs at one address.", ["4h on-site labour", "Minor consumables included", "Photo log of completed items"], ["Major materials"], { low: 4, high: 4 }, 480, ["handyman"]),
  q("qt-035", "General maintenance — full day", "General Maintenance", "Block of 8 hours for a punch-list of minor jobs at one address.", ["8h on-site labour", "Minor consumables included", "Photo log of completed items"], ["Major materials"], { low: 8, high: 8 }, 880, ["handyman"]),
  q("qt-036", "Smoke alarm replacement", "General Maintenance", "Replace existing battery smoke alarm with 10-year sealed unit.", ["Per alarm", "Test on install"], ["Hardwired units"], { low: 0.5, high: 1 }, 120, ["safety"]),
  q("qt-037", "TV wall mount", "General Maintenance", "Wall-mount a TV onto plaster or brick using a supplied or new bracket.", ["Mount install", "Level & secure", "Conceal cable in-wall (single drop)"], ["Power point relocation"], { low: 1, high: 3 }, 280, ["handyman"]),
  q("qt-038", "Picture rail / shelving install", "General Maintenance", "Install a shelf or picture rail up to 2.4m on a single wall.", ["Locate studs", "Level & secure", "Brackets included"], [], { low: 1, high: 2 }, 220, ["handyman"]),
  q("qt-039", "Pergola minor repair", "Carpentry", "Replace or re-fix loose pergola members, no structural redesign.", ["Up to 4 members refixed", "Galvanised fixings"], ["Structural redesign"], { low: 2, high: 5 }, 580, ["carpentry"]),
  q("qt-040", "Timber paling fence repair", "Carpentry", "Re-fix or replace failed palings to a single panel run.", ["Up to 12 palings", "Galv nails/screws"], ["New posts"], { low: 2, high: 4 }, 420, ["fence"]),
  q("qt-041", "Replace 1 fence post", "Carpentry", "Dig out and replace one failed timber fence post in concrete.", ["1 × treated pine post", "Concrete footing", "Refit rails"], [], { low: 2, high: 4 }, 480, ["fence"]),
  q("qt-042", "Temporary tarp — storm damage", "Emergency Temporary Works", "After-hours capable temporary covering to stop active water ingress.", ["HD tarp", "Sandbag/weight fixings", "Photo handover"], ["Permanent repair"], { low: 1, high: 3 }, 520, ["emergency"]),
  q("qt-043", "Make-safe — fallen branch", "Emergency Temporary Works", "Make-safe damaged tiles / gutters after fallen debris.", ["Remove debris from roof", "Temporary cover", "Damage assessment"], ["Tree removal"], { low: 2, high: 4 }, 580, ["emergency"]),
  q("qt-044", "Roof inspection & written report", "Inspections & Diagnostics", "Full visual roof inspection with photo report and recommendations.", ["External walk", "Internal cavity check", "Written photo report"], ["Repair works"], { low: 1, high: 2.5 }, 280, ["inspection"]),
  q("qt-045", "Pre-purchase property roof check", "Inspections & Diagnostics", "Buyer-focused roof condition report ahead of settlement.", ["External + internal", "Photo report", "Indicative remediation costs"], ["Engineering certification"], { low: 1.5, high: 3 }, 380, ["inspection", "pre-purchase"]),
  q("qt-046", "Leak diagnosis — multi-trade", "Inspections & Diagnostics", "Investigative diagnosis across roof, plumbing-adjacent and waterproofing causes.", ["Site inspection", "Targeted moisture checks", "Written cause analysis"], ["Invasive testing"], { low: 2, high: 4 }, 480, ["diagnosis"]),
  q("qt-047", "Annual maintenance plan visit", "General Maintenance", "Single scheduled visit under the annual maintenance plan.", ["Gutter visual", "Roof visual", "Wet-area silicone check", "Photo log"], [], { low: 1.5, high: 3 }, 320, ["maintenance", "recurring"]),
  q("qt-048", "Insurance scope of works", "Design / Consultation", "Document scope of works for an insurance claim.", ["Site visit", "Itemised scope", "Photos & measurements"], ["Strata correspondence"], { low: 2, high: 4 }, 420, ["insurance", "scope"]),
  q("qt-049", "Heritage roof advice", "Design / Consultation", "Consult on heritage-appropriate repair methods and materials.", ["On-site consult", "Material recommendations", "Written summary"], ["Council liaison"], { low: 1.5, high: 3 }, 380, ["heritage"]),
  q("qt-050", "Site safety set-up — heights", "Design / Consultation", "Establish edge protection / harness anchors for upcoming works.", ["Anchor install", "Edge protection", "SWMS"], ["Scaffold hire"], { low: 3, high: 6 }, 880, ["safety", "heights"]),
];

/* ──────────────────────────────────────────────────────────────────────────
 * 50 FOLLOW-UP TEMPLATES
 * ────────────────────────────────────────────────────────────────────────── */

const f = (id: string, title: string, stage: FollowupTemplate["stage"], channel: FollowupTemplate["channel"], body: string): FollowupTemplate =>
  ({ id, title, stage, channel, body });

export const FOLLOWUP_TEMPLATES: FollowupTemplate[] = [
  f("fu-001", "New lead — first reply (SMS)", "lead", "sms",
    `Hi {{name}}, this is {{tech}} from Home Trades Co — thanks for reaching out about {{job}}. When suits to call you for a quick chat?`),
  f("fu-002", "New lead — first reply (email)", "lead", "email",
    `Hi {{name}},\n\nThanks for the enquiry about {{job}}. I'd like to ask a couple of quick questions so we can give you an accurate price the first time.\n\nWhat's a good time today or tomorrow for a 5-minute call?\n\nCheers,\n{{tech}} — Home Trades Co.`),
  f("fu-003", "Lead — 24h no answer", "lead", "either",
    `Hi {{name}}, {{tech}} from Home Trades Co. Couldn't reach you yesterday about {{job}}. Happy to text/email instead if easier — what works for you?`),
  f("fu-004", "Lead — 3-day nudge", "lead", "either",
    `Hi {{name}}, just following up on your {{job}} enquiry. If timing has changed, no stress — let me know and I'll park it. Otherwise happy to lock in a free inspection.`),
  f("fu-005", "Lead — 7-day final nudge", "lead", "either",
    `Hi {{name}}, last check-in on your {{job}} enquiry. I'll close the file my end unless I hear back. You're welcome to come back to us any time.`),
  f("fu-006", "Booked inspection confirmation", "lead", "sms",
    `Confirming {{tech}} will be at {{address}} on {{date}} between {{window}}. Reply C to confirm or R to reschedule.`),
  f("fu-007", "Day-before inspection reminder", "lead", "sms",
    `Hi {{name}}, quick reminder {{tech}} is heading your way tomorrow ({{date}}) between {{window}} for {{job}}.`),
  f("fu-008", "Quote sent — same day", "quote-sent", "email",
    `Hi {{name}},\n\nYour quote for {{job}} is attached / in the portal. Have a read when you get a chance and let me know if anything needs adjusting.\n\nHappy to walk through it on a quick call too.\n\n— {{tech}}`),
  f("fu-009", "Quote sent — 48h check-in", "quote-sent", "either",
    `Hi {{name}}, just checking the quote for {{job}} came through OK. Anything you'd like clarified?`),
  f("fu-010", "Quote — soft 5-day follow-up", "quote-sent", "either",
    `Hi {{name}}, no pressure — just touching base on the {{job}} quote. Any questions or anything to tweak?`),
  f("fu-011", "Quote — 10-day check-in", "quote-cold", "either",
    `Hi {{name}}, hope you're well. Wanted to see if the {{job}} quote still suits, or if priorities have shifted?`),
  f("fu-012", "Quote — 14-day price hold reminder", "quote-cold", "either",
    `Hi {{name}}, the quote for {{job}} is valid for another {{daysLeft}} days. Happy to lock you in this week if it suits.`),
  f("fu-013", "Quote — 21-day re-engage", "quote-cold", "either",
    `Hi {{name}}, just bumping the {{job}} quote up your inbox. Still keen, or shall I park it for now?`),
  f("fu-014", "Quote — 30-day expiry warning", "quote-cold", "either",
    `Hi {{name}}, the {{job}} quote expires in a few days. Materials pricing has been steady but I can't guarantee that beyond expiry. Let me know if you'd like to proceed.`),
  f("fu-015", "Quote — gentle close", "quote-cold", "either",
    `Hi {{name}}, totally fine if the timing isn't right. Want me to close this one out, or keep it on file for later?`),
  f("fu-016", "Quote — price objection reply", "quote-sent", "email",
    `Hi {{name}}, thanks for the honest feedback on the price. I can show you exactly what makes up the quote and where we can trim if you'd like — happy to send a Bronze/Silver/Gold options sheet.`),
  f("fu-017", "Quote — scope reduction offer", "quote-sent", "email",
    `Hi {{name}}, if budget is tight we can phase the works — start with the urgent leak repair now and book the restoration in 3-6 months. Want me to break that out?`),
  f("fu-018", "Quote accepted — thank you", "post-job", "email",
    `Thanks {{name}} — appreciate the trust on the {{job}}. Next steps:\n1. Deposit of {{deposit}} (details to follow)\n2. We'll confirm your start date within 24h\n3. Any questions just reply here.\n— {{tech}}`),
  f("fu-019", "Job booked confirmation", "post-job", "sms",
    `Confirmed: {{job}} booked for {{date}} between {{window}}. We'll text the morning of. Reply R to reschedule.`),
  f("fu-020", "Day-before job reminder", "post-job", "sms",
    `Reminder: {{tech}} arrives tomorrow between {{window}} for {{job}}. Anything we should know — pets, parking, access?`),
  f("fu-021", "Morning-of arrival ETA", "post-job", "sms",
    `On our way — ETA {{eta}}. Driving a {{vehicle}}. — {{tech}}`),
  f("fu-022", "Mid-job photo update", "post-job", "sms",
    `Quick update on {{job}}: {{progressNote}}. Photos in your portal. Any questions just reply.`),
  f("fu-023", "Variation needed mid-job", "post-job", "either",
    `Hi {{name}}, we've uncovered {{issue}} during {{job}}. Recommendation: {{recommendation}}. Estimate {{variationCost}}. Reply Y to proceed or call to discuss.`),
  f("fu-024", "Job completed — handover", "post-job", "email",
    `Hi {{name}}, {{job}} is wrapped. Before/after photos are in your portal. Invoice will follow shortly with payment options. Anything not 100% — let me know straight away.`),
  f("fu-025", "Post-job 24h check-in", "post-job", "sms",
    `Hi {{name}}, how's everything looking after yesterday's {{job}}? Reply 👍 if all good or let us know if anything needs attention.`),
  f("fu-026", "Post-job 7-day check-in", "post-job", "either",
    `Hi {{name}}, just a week since we wrapped {{job}}. All holding up well? Don't be a stranger if anything pops up.`),
  f("fu-027", "Invoice issued", "post-job", "email",
    `Hi {{name}}, your invoice for {{job}} is attached and in your portal. Payment terms {{terms}}. Cheers.`),
  f("fu-028", "Invoice — gentle reminder 3 days post-due", "post-job", "either",
    `Hi {{name}}, just a friendly reminder invoice {{invoiceNo}} for {{amount}} is now due. Easy pay link: {{payLink}}`),
  f("fu-029", "Invoice — 7 days overdue", "post-job", "either",
    `Hi {{name}}, invoice {{invoiceNo}} for {{amount}} is now 7 days past due. Anything getting in the way of payment we can help with?`),
  f("fu-030", "Invoice — 14 days overdue", "post-job", "email",
    `Hi {{name}}, invoice {{invoiceNo}} (${"{{amount}}"}) is 14 days overdue. Please action by {{deadline}} or reach out to discuss a plan. — {{tech}}`),
  f("fu-031", "Invoice paid — thank you", "post-job", "either",
    `Thanks {{name}}, payment received for {{job}}. Receipt is in your portal. Appreciate your business.`),
  f("fu-032", "Ask for review — 3 days post-job", "review", "sms",
    `Hi {{name}}, hope {{job}} is treating you well. If you've a spare minute, a Google review goes a long way for a small business: {{reviewLink}}`),
  f("fu-033", "Ask for review — email version", "review", "email",
    `Hi {{name}},\n\nThanks again for choosing us for {{job}}. If you'd be willing to leave a quick Google review it really helps — link below.\n\n{{reviewLink}}\n\nMuch appreciated,\n{{tech}}`),
  f("fu-034", "Review thank-you (5★)", "review", "either",
    `Thanks for the kind review {{name}} — really made our day. We're here whenever you need us next.`),
  f("fu-035", "Review recovery (≤3★)", "review", "email",
    `Hi {{name}}, sorry the experience wasn't a 5. I'd like to make it right — can we jump on a quick call so I can hear the detail and put a plan together?`),
  f("fu-036", "Maintenance — 6-month gutter check", "maintenance", "either",
    `Hi {{name}}, it's been 6 months since we cleaned your gutters. Want me to lock in a clean ahead of storm season?`),
  f("fu-037", "Maintenance — annual roof check", "maintenance", "either",
    `Hi {{name}}, your annual roof check is due. We can include a free gutter visual while we're there. Want me to book in?`),
  f("fu-038", "Pre-storm proactive offer", "maintenance", "sms",
    `Heads up — heavy weather forecast for {{date}}. Want us to pop out for a quick make-safe inspection before it hits?`),
  f("fu-039", "Post-storm wellness check", "maintenance", "sms",
    `Hi {{name}}, hope the storm didn't cause damage. Any concerns let us know — we keep a few priority slots for existing customers.`),
  f("fu-040", "Win-back — 6 months silent", "win-back", "either",
    `Hi {{name}}, it's been a little while. Anything on the to-do list we can help knock off? Existing-customer pricing still applies.`),
  f("fu-041", "Win-back — 12 months silent", "win-back", "email",
    `Hi {{name}}, looking back through the books I noticed it's been ~12 months since we last visited. Quick reminder we're here when you need us — and a free 15-min phone consult is on the house.`),
  f("fu-042", "Lost quote — 60 days later", "win-back", "email",
    `Hi {{name}}, you considered us for {{job}} a couple of months back. Did you end up getting it sorted? Happy to revisit if not.`),
  f("fu-043", "Seasonal nudge — pre-winter", "maintenance", "either",
    `Hi {{name}}, winter's around the corner — best time for gutter clean & roof check. Want a slot before the rain?`),
  f("fu-044", "Seasonal nudge — pre-summer", "maintenance", "either",
    `Hi {{name}}, summer storm season ahead. We're booking in pre-season checks now — want me to slot you in?`),
  f("fu-045", "Referral thank-you", "review", "either",
    `Thanks for the referral {{name}} — really appreciated. Coffee on us next visit. ☕`),
  f("fu-046", "Referral program offer", "post-job", "email",
    `Hi {{name}}, if {{job}} hit the mark and you know anyone needing similar work, we offer ${"{{referralReward}}"} off their first invoice and the same back to you.`),
  f("fu-047", "Reschedule — weather", "post-job", "sms",
    `Hi {{name}}, forecast for {{date}} is too wet to be safe on the roof. Closest dry window is {{newDate}} — does that work?`),
  f("fu-048", "Reschedule — running late", "post-job", "sms",
    `Hi {{name}}, the job before yours is running long. New ETA {{newEta}}. Sorry for the shuffle — happy to bump to {{altDate}} if better.`),
  f("fu-049", "Deposit reminder", "post-job", "sms",
    `Hi {{name}}, just a nudge on the {{deposit}} deposit for {{job}} to lock in {{date}}. Pay link: {{payLink}}`),
  f("fu-050", "Birthday / anniversary touch", "win-back", "sms",
    `Hi {{name}}, year on from {{job}} — hope it's still serving you well. Drop us a line any time.`),
];

/* ──────────────────────────────────────────────────────────────────────────
 * 20 VARIATION TEMPLATES
 * ────────────────────────────────────────────────────────────────────────── */

const v = (id: string, title: string, trigger: string, body: string, pricingHint: string): VariationTemplate =>
  ({ id, title, trigger, body, pricingHint });

export const VARIATION_TEMPLATES: VariationTemplate[] = [
  v("var-001", "Hidden rotted timber discovered", "On removal of fascia, rot extends past the quoted section.",
    "Additional {{lm}}m of fascia requires replacement due to concealed rot. Continuing without replacement would leave the new section bridging unsound timber.",
    "Add fascia rate × additional lineal metres + extra primer."),
  v("var-002", "Asbestos suspected", "Material removed reveals likely AC sheeting.",
    "Suspected asbestos containing material identified. Works paused on affected area pending sample and licensed removal quote.",
    "Pause + sampling fee, separate licensed removal quote."),
  v("var-003", "Additional cracked tiles found", "More cracked tiles than quoted surface inspection indicated.",
    "Found {{count}} additional cracked tiles during walk. Replacing avoids return visit and seals related leak risk.",
    "Add per-tile rate × additional count."),
  v("var-004", "Brittle / failing battens", "Battens cannot be reused under new tiles.",
    "Existing battens are split / nail-sick and unsuitable to receive tiles. Replacement required for warranty.",
    "Add metre rate of treated batten + fixings."),
  v("var-005", "Rusted gutter detected mid-clean", "Cleaning exposes pin-holes / rust-through.",
    "Cleaning has exposed pin-holes in {{lm}}m of gutter. Recommend section replacement to avoid imminent overflow.",
    "Add gutter replacement metre rate."),
  v("var-006", "Stormwater line collapsed", "Jetting reveals collapse, not blockage.",
    "Stormwater line is collapsed at ~{{depth}}m. Jetting will not resolve — excavation and re-laying required.",
    "Separate excavation quote, pause current works to billed point."),
  v("var-007", "Skylight beyond reseal", "Unit cracked / perished beyond reseal scope.",
    "Skylight dome is perished and cannot be reliably resealed. Replacement unit recommended.",
    "Replace reseal cost with new unit + flashing labour."),
  v("var-008", "Extra access controls needed", "Pitch or fragility requires harness / EWP not quoted.",
    "Site conditions require additional access controls beyond the original scope.",
    "Add EWP day-hire or harness set-up labour."),
  v("var-009", "After-hours work requested", "Customer requests evening/weekend completion.",
    "After-hours works requested by customer.",
    "Apply after-hours loading per rate card."),
  v("var-010", "Additional waterproofing membrane", "Substrate condition demands extra membrane coat.",
    "Substrate is more porous than expected; an additional membrane coat is recommended for warranty.",
    "Add product cost + 0.5h labour per coat."),
  v("var-011", "Plaster damage from leak", "Removing leak source revealed wet/blown plaster.",
    "Plaster behind affected area is blown and will fail short-term. Patch and set recommended while access is open.",
    "Add plaster patch rate."),
  v("var-012", "Paint reinstatement", "New plaster/fascia needs paint blend.",
    "Newly replaced sections will be raw — paint reinstatement recommended for a finished result.",
    "Add painting line item (separate trade if applicable)."),
  v("var-013", "Pest activity discovered", "Termite mudding / rodent damage uncovered.",
    "Pest activity discovered during works. Recommend a licensed pest inspection before close-up.",
    "Separate pest inspection cost."),
  v("var-014", "Customer-supplied materials defective", "Items supplied by customer don't fit / are damaged.",
    "Materials supplied by the customer are not fit for purpose. Options: source replacement (cost added) or pause works.",
    "Replacement material cost + small handling fee."),
  v("var-015", "Council/permit requirement", "Work now triggers permit / certifier sign-off.",
    "Scope change triggers a permit / certifier requirement. Will pause until paperwork is cleared.",
    "Permit cost pass-through + admin time."),
  v("var-016", "Upgrade in material grade", "Customer elects higher-grade product mid-job.",
    "Customer upgrade from {{from}} to {{to}}. Cost difference and any restocking applied.",
    "Material cost delta + any restock fee."),
  v("var-017", "Reduction in scope", "Customer descopes part of works.",
    "Customer-requested reduction in scope. Confirmed cost reduction noted below.",
    "Credit per descoped line item (less any committed materials)."),
  v("var-018", "Make-good additional area", "Damage outside scope identified, customer requests fix.",
    "Customer has requested we make good an additional area while on site.",
    "Add T&M block (1-2h) + materials."),
  v("var-019", "Site delay caused by other trades", "Other trades have blocked our work window.",
    "Site not ready due to other trades. We have allowed {{wait}}h waiting time. Beyond this a return-fee will apply.",
    "Waiting time per hour + possible return fee."),
  v("var-020", "Weather hold", "Conditions unsafe to continue mid-job.",
    "Works paused due to unsafe weather. Will resume at next available dry slot — no additional cost unless make-safe required.",
    "Usually nil; add make-safe if needed."),
];

/* ──────────────────────────────────────────────────────────────────────────
 * INSPECTION REPORT TEMPLATES
 * ────────────────────────────────────────────────────────────────────────── */

export const INSPECTION_REPORTS: InspectionReportTemplate[] = [
  {
    id: "insp-roof-general",
    name: "Roof — General Condition Report",
    scope: "Visual inspection of pitched roof, gutters, flashings and accessible roof cavity.",
    sections: [
      { heading: "External — field of roof", checks: ["Tile / sheet condition", "Cracked / slipped tiles", "Surface coating wear", "Moss / lichen presence", "Fastener corrosion"] },
      { heading: "Ridges & hips", checks: ["Pointing condition", "Bedding cracks", "Cap alignment", "End-cap seal"] },
      { heading: "Flashings & penetrations", checks: ["Chimney flashings", "Vent pipe flashings", "Skylight perimeter", "Aerial / solar penetrations"] },
      { heading: "Valleys & gutters", checks: ["Valley iron condition", "Debris levels", "Gutter fall & overflow", "Downpipe flow"] },
      { heading: "Internal cavity (where safe)", checks: ["Daylight / sky visible", "Insulation staining", "Timber moisture", "Rodent / pest evidence"] },
    ],
    recommendationsBlock: "Findings ranked Priority 1 (do now) / Priority 2 (within 12 months) / Priority 3 (monitor). Indicative cost ranges provided per item.",
  },
  {
    id: "insp-pre-purchase",
    name: "Pre-Purchase Roof & External Report",
    scope: "Buyer-side condition report on roof, gutters and adjacent external building envelope.",
    sections: [
      { heading: "Roof structure (visual)", checks: ["Sag / deflection", "Visible structural movement", "Tile/sheet age estimate"] },
      { heading: "Water management", checks: ["Gutter condition", "Downpipe condition", "Stormwater visible connections"] },
      { heading: "External walls (adjacent)", checks: ["Render cracking", "Movement at openings", "Damp / efflorescence"] },
      { heading: "Wet-area envelope (external)", checks: ["Bathroom external wall damp", "Hot water unit condition", "Visible plumbing-adjacent issues"] },
    ],
    recommendationsBlock: "Report explicitly excludes engineering certification. Recommend dedicated trades where Priority 1 items identified.",
  },
  {
    id: "insp-leak-diagnosis",
    name: "Leak Diagnosis Report",
    scope: "Targeted investigation of reported water ingress with photographic evidence.",
    sections: [
      { heading: "Symptom mapping", checks: ["Ceiling stain location & size", "Pattern (active / historic)", "Weather correlation"] },
      { heading: "Likely sources investigated", checks: ["Roof field above stain", "Adjacent flashings", "Skylight / vent", "Plumbing-adjacent risk", "Window / cladding above"] },
      { heading: "Tests performed", checks: ["Visual", "Moisture meter (if applicable)", "Hose test (controlled)"] },
      { heading: "Findings", checks: ["Primary cause", "Contributing causes", "Items requiring exclusion / further test"] },
    ],
    recommendationsBlock: "Recommended remediation set, with Bronze / Silver / Gold options where appropriate.",
  },
  {
    id: "insp-gutter-storm",
    name: "Pre-Storm Gutter & Stormwater Check",
    scope: "Fast-turnaround check ahead of forecast severe weather.",
    sections: [
      { heading: "Gutters", checks: ["Debris load", "Visible rust / pin-holes", "Joints & end-caps"] },
      { heading: "Downpipes", checks: ["Flow test", "Connection integrity", "Above-ground vs below-ground transition"] },
      { heading: "Roof drainage path", checks: ["Valleys clear", "Box gutters clear (where present)", "Overflow points"] },
    ],
    recommendationsBlock: "Same-day make-safe quote provided where Priority 1 items found.",
  },
  {
    id: "insp-insurance-scope",
    name: "Insurance Damage Scope Report",
    scope: "Documentary scope-of-works for an insurance claim event.",
    sections: [
      { heading: "Event details", checks: ["Date & time", "Type (storm/impact/fire/water)", "Weather reference"] },
      { heading: "Damage observed", checks: ["Itemised by element", "Photo reference per item", "Measurements & quantities"] },
      { heading: "Recommended remediation", checks: ["Make-safe", "Permanent repair", "Replacement vs repair rationale"] },
      { heading: "Exclusions / pre-existing", checks: ["Items deemed pre-existing", "Items requiring specialist trades"] },
    ],
    recommendationsBlock: "Itemised costing aligned to scope items, suitable for adjuster review.",
  },
];

/* ──────────────────────────────────────────────────────────────────────────
 * DEPOSIT REQUEST TEMPLATES
 * ────────────────────────────────────────────────────────────────────────── */

const d = (id: string, title: string, tone: DepositRequestTemplate["tone"], channel: DepositRequestTemplate["channel"], body: string): DepositRequestTemplate =>
  ({ id, title, tone, channel, body });

export const DEPOSIT_REQUESTS: DepositRequestTemplate[] = [
  d("dep-001", "Warm — standard", "warm", "either",
    `Hi {{name}}, thanks for choosing Home Trades Co for {{job}}.\n\nTo lock in your booking on {{date}}, please transfer the {{depositPct}}% deposit of {{deposit}}.\n\nBSB: {{bsb}}  Acc: {{acc}}  Ref: {{ref}}\nOr pay online: {{payLink}}\n\nOnce received we'll confirm your start. Cheers — {{tech}}`),
  d("dep-002", "Brief — SMS", "brief", "sms",
    `Hi {{name}}, deposit for {{job}}: {{deposit}}. Pay: {{payLink}}. Locks in {{date}}. — Home Trades Co.`),
  d("dep-003", "Formal — written quote terms", "formal", "email",
    `Dear {{name}},\n\nFurther to your acceptance of quote {{quoteNo}} for {{job}}, please find below details to remit the agreed deposit of {{deposit}} ({{depositPct}}% of contract value).\n\nBank: {{bank}}\nBSB: {{bsb}}\nAccount: {{acc}}\nReference: {{ref}}\n\nWorks will be programmed upon receipt of cleared funds. Please reply with remittance confirmation.\n\nRegards,\n{{tech}}\nHome Trades Co.`),
  d("dep-004", "Premium — high-value project", "premium", "email",
    `Hi {{name}},\n\nDelighted to be working with you on {{job}}. To formalise the booking and secure the materials window with our suppliers, the agreed {{depositPct}}% deposit of {{deposit}} is now due.\n\nPayment options:\n• Direct deposit — BSB {{bsb}} / Acc {{acc}} / Ref {{ref}}\n• Card via secure link — {{payLink}}\n\nOn receipt we'll issue a project schedule and assign your dedicated project lead.\n\nThank you again for the trust.\n— {{tech}}`),
  d("dep-005", "Urgent — make-safe / emergency", "urgent", "sms",
    `Hi {{name}}, to dispatch the emergency crew for {{job}} we need the {{deposit}} call-out deposit. Pay: {{payLink}}. We roll as soon as it lands.`),
  d("dep-006", "Warm — first-time customer reassurance", "warm", "email",
    `Hi {{name}},\n\nFirst-time customers often ask why a deposit — it covers material orders and locks in your slot in our diary. It's {{depositPct}}% of the total ({{deposit}}) and the balance is only payable after you're happy with the finished work.\n\nPay link: {{payLink}}\nBSB: {{bsb}} / Acc: {{acc}} / Ref: {{ref}}\n\nAny questions just reply.\n— {{tech}}`),
  d("dep-007", "Brief — reminder (24h after request)", "brief", "sms",
    `Hi {{name}}, friendly nudge on the {{deposit}} deposit for {{job}}. Pay: {{payLink}}. Day still booked your end?`),
  d("dep-008", "Formal — staged deposit (progress)", "formal", "email",
    `Dear {{name}},\n\nAs per the agreed payment schedule, the progress deposit of {{deposit}} is now due ahead of the next stage ({{stage}}).\n\nBSB {{bsb}} / Acc {{acc}} / Ref {{ref}}, or pay online: {{payLink}}.\n\nWorks will proceed upon receipt.\n\nRegards,\n{{tech}}`),
  d("dep-009", "Warm — flexible payment", "warm", "either",
    `Hi {{name}}, if a single deposit is awkward, we're happy to split it into {{splitCount}} payments of {{splitAmount}}. Let me know what's easier and I'll send a fresh link.`),
  d("dep-010", "Premium — confirmation receipt", "premium", "either",
    `Thanks {{name}}, deposit of {{deposit}} received for {{job}}. You're locked in for {{date}}. Project lead {{tech}} will be in touch 48h prior with the final pre-start checklist.`),
];

/* ──────────────────────────────────────────────────────────────────────────
 * Aggregate index used by the browser route.
 * ────────────────────────────────────────────────────────────────────────── */

export const TEMPLATE_LIBRARY_INDEX = {
  quotes: QUOTE_TEMPLATES,
  followups: FOLLOWUP_TEMPLATES,
  variations: VARIATION_TEMPLATES,
  inspections: INSPECTION_REPORTS,
  deposits: DEPOSIT_REQUESTS,
} as const;
