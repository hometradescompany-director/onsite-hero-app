import { getRegistry } from "@/modules/registry";
// Dashboard is a projection; the read of last resort is the event spine.
export const REGISTRY = getRegistry("system_event");
