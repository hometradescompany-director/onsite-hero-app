// Steward — client-side fire-and-forget event recorder.
//
// Thin wrapper around the `emitSystemEvent` server function so UI code can
// log meaningful actions without worrying about errors, awaits, or auth
// failures. Failures are swallowed — events are observability, not a
// blocking dependency of the user action.

import { emitSystemEvent } from "./emit.functions";
import type { SystemEventInput } from "../types";

export function recordEvent(input: SystemEventInput): void {
  try {
    void emitSystemEvent({ data: input }).catch((err) => {
      if (typeof console !== "undefined") {
        console.warn("[steward] recordEvent failed", input.name, err);
      }
    });
  } catch (err) {
    if (typeof console !== "undefined") {
      console.warn("[steward] recordEvent threw", input.name, err);
    }
  }
}
