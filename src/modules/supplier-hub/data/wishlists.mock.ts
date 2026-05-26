import type { WishlistList } from "../types";

export const MOCK_WISHLISTS: WishlistList[] = [
  {
    id: "wl-1",
    title: "Smith St re-roof",
    trade: "Roofing",
    jobId: "job-demo",
    jobTitle: "Smith St re-roof",
    supplierId: "sup-ad-roofing",
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 2).toISOString(),
    items: [
      { id: "i1", name: "Colorbond Surfmist sheet", brand: "Colorbond", quantity: 48, unit: "lm", estimatedUnitPrice: 24.5, urgency: "High", status: "Ordered", supplierId: "sup-ad-roofing" },
      { id: "i2", name: "Quad gutter 115mm", quantity: 24, unit: "lm", estimatedUnitPrice: 14.8, urgency: "Standard", status: "Quoted", supplierId: "sup-ad-roofing" },
      { id: "i3", name: "Roofing screws 65mm", quantity: 4, unit: "box", estimatedUnitPrice: 42, urgency: "Standard", status: "Draft", supplierId: "sup-bunnings" },
    ],
  },
  {
    id: "wl-2",
    title: "Burwood bathroom rough-in",
    trade: "Plumbing",
    jobTitle: "Burwood bathroom",
    supplierId: "sup-tradelink",
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString(),
    items: [
      { id: "i1", name: "PVC DWV 100mm", quantity: 12, unit: "lm", estimatedUnitPrice: 12.5, urgency: "Urgent", status: "Ordered", supplierId: "sup-tradelink" },
      { id: "i2", name: "PVC fittings pack", quantity: 1, unit: "kit", estimatedUnitPrice: 95, urgency: "Urgent", status: "Ordered", supplierId: "sup-tradelink" },
    ],
  },
  {
    id: "wl-3",
    title: "Vehicle kit top-up",
    trade: "Maintenance",
    createdAt: new Date().toISOString(),
    items: [
      { id: "i1", name: "Cordless impact driver", quantity: 1, unit: "ea", estimatedUnitPrice: 299, urgency: "Low", status: "Draft", supplierId: "sup-bunnings" },
      { id: "i2", name: "Silicone clear", quantity: 6, unit: "ea", estimatedUnitPrice: 11.5, urgency: "Standard", status: "Draft", supplierId: "sup-bunnings" },
    ],
  },
];
