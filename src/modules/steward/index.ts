// Steward pillar — rules, architecture, system events.
//
// Public surface: type definitions + the canonical `emit` helper.
// All producers across pillars should call `emitSystemEvent` rather than
// writing to `system_events` directly.
export * from "./types";
export { emitSystemEvent, emitSystemEvents } from "./lib/emit.functions";
export { listRecentSystemEvents } from "./lib/list.functions";
export { recordEvent } from "./lib/record";
