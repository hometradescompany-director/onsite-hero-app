// Console layer — public barrel. Declarative only in v0.1.
export * from "./types";
export {
  CONSOLE_MANIFEST,
  getDomain,
  getConsole,
  consolesForDomain,
} from "./manifest";

// Module bindings + salience ordering (Phase B).
export * from "./routing";
