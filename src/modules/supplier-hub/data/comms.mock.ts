import type { CommsEntry } from "../types";

export const MOCK_COMMS: CommsEntry[] = [
  {
    id: "c1",
    supplierId: "sup-ad-roofing",
    contactId: "c1",
    channel: "Call",
    at: new Date(Date.now() - 1000 * 60 * 30).toISOString(),
    summary: "Confirmed Surfmist sheet delivery for tomorrow before 2pm.",
    direction: "out",
  },
  {
    id: "c2",
    supplierId: "sup-tradelink",
    channel: "Email",
    at: new Date(Date.now() - 1000 * 60 * 60 * 5).toISOString(),
    summary: "Tradelink confirmed PVC fittings backorder — ETA Friday.",
    direction: "in",
  },
  {
    id: "c3",
    supplierId: "sup-bunnings",
    channel: "Portal Note",
    at: new Date(Date.now() - 1000 * 60 * 60 * 26).toISOString(),
    summary: "PowerPass order PP-9981 collected from Alexandria store.",
    direction: "out",
  },
];
