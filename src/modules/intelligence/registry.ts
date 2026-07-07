import { getRegistry } from "@/modules/registry";
// Intelligence is the read-side of the steward spine.
export const REGISTRY = getRegistry("system_event");
export const METRIC_REGISTRY = getRegistry("metric");
export const ANALYTIC_REGISTRY = getRegistry("analytic");
