import type { ProcurementOrder, SpendBucket } from "../types";

export const MOCK_ORDERS: ProcurementOrder[] = [
  {
    id: "o1",
    reference: "PO-2026-0241",
    supplierId: "sup-ad-roofing",
    jobId: "job-demo",
    jobTitle: "Smith St re-roof",
    status: "In Transit",
    total: 1840,
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString(),
    etaAt: new Date(Date.now() + 1000 * 60 * 60 * 6).toISOString(),
    itemCount: 6,
    trackingNote: "Driver Mark · ETA before 2pm",
  },
  {
    id: "o2",
    reference: "PP-9981",
    supplierId: "sup-bunnings",
    status: "Delivered",
    total: 312.4,
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 30).toISOString(),
    itemCount: 9,
  },
  {
    id: "o3",
    reference: "TL-44120",
    supplierId: "sup-tradelink",
    jobTitle: "Burwood bathroom",
    status: "Delayed",
    total: 612,
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 50).toISOString(),
    etaAt: new Date(Date.now() + 1000 * 60 * 60 * 24).toISOString(),
    itemCount: 4,
    trackingNote: "Backorder on PVC fittings pack",
  },
  {
    id: "o4",
    reference: "ST-7720",
    supplierId: "sup-stratco",
    status: "Confirmed",
    total: 980,
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 4).toISOString(),
    etaAt: new Date(Date.now() + 1000 * 60 * 60 * 72).toISOString(),
    itemCount: 3,
  },
];

export const MOCK_SPEND_BY_SUPPLIER: SpendBucket[] = [
  { label: "Bunnings PowerPass", value: 4200 },
  { label: "A & D Roofing", value: 2800 },
  { label: "Tradelink", value: 1900 },
  { label: "Stratco", value: 1200 },
  { label: "Neway", value: 640 },
];

export const MOCK_SPEND_BY_CATEGORY: SpendBucket[] = [
  { label: "Roofing", value: 4100 },
  { label: "Plumbing", value: 2400 },
  { label: "Hardware", value: 1800 },
  { label: "Timber", value: 1300 },
  { label: "Landscape", value: 640 },
];
