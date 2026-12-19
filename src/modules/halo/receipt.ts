import type { EvidenceReceipt } from "@/contracts/iris-artifact/v1";
import { simulate } from "./simulation";

/** Read-only HALO observation for Iris; small run so it is cheap in the browser. */
export function haloBarrierReceipt(seed = 7): EvidenceReceipt {
  const r = simulate({ trajectories: 500, steps: 30, drift: 0.2, seed });
  return {
    kind: "evidence_receipt",
    title: "HALO barrier check",
    source: "HALO simulation (local, no authority)",
    status: "simulated",
    facts: [
      { label: "Proposals", value: String(r.proposals) },
      { label: "Rejected", value: String(r.rejected) },
      { label: "Cross-cluster moves", value: String(r.crossCluster) },
    ],
  };
}
