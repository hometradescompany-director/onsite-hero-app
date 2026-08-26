/**
 * Witness — tamper-evident field observation.
 *
 * Extraction contract: this package must remain independently publishable as a
 * standalone offline app. It imports nothing from the host application, no
 * framework, and no network client. See README.md.
 */
export * from "./protocol";
export * from "./core";
export * from "./storage";
export { Recorder, witness } from "./sdk";
export type { EvidenceBundle } from "./core/bundle";
