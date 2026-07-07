import { getRegistry } from "@/modules/registry";
// Portal is a read-projection over customer + property registries.
export const REGISTRY = getRegistry("customer");
