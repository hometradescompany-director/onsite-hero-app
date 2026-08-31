// Historical ingestion orchestration. SERVER ONLY.
//
// Fails closed at every boundary: unverified custody never reaches the model,
// and only `accepted` candidates reach the event spine.

import { adminEmitEvents } from "@/modules/steward/lib/admin-emit";
import type { CustodyEntry } from "@/modules/provenance-intake/types";
import { accountCalibration, selectCalibrationSample } from "./calibration";
import { buildCandidate } from "./pipeline";
import { buildHistoricalEvent, HISTORICAL_INGESTION_RUN_EVENT } from "./emission";
import type { ImageInterpreter } from "./interpreter";
import {
  HISTORICAL_BATCH_KIND,
  type HistoricalIngestionBatch,
  type HistoricalTransitionCandidate,
} from "./types";

export interface IngestInput {
  batchId: string;
  entries: readonly CustodyEntry[];
  interpreter: ImageInterpreter;
  /** Reads verified custody bytes. Only called for verified entries. */
  readCustodyBytes: (objectPath: string) => Promise<Uint8Array>;
  mode: HistoricalIngestionBatch["mode"];
  now?: () => Date;
  heuristicEstimatedCostAud?: number;
  emit?: boolean;
}

export async function runHistoricalIngestion(
  input: IngestInput,
): Promise<HistoricalIngestionBatch> {
  const now = input.now ?? (() => new Date());
  const startedAt = now().toISOString();
  const selection = selectCalibrationSample(input.entries);
  const candidates: HistoricalTransitionCandidate[] = [];

  if (selection.selected.length === 0) {
    const completedAt = now().toISOString();
    return {
      kind: HISTORICAL_BATCH_KIND,
      batchId: input.batchId,
      startedAt,
      completedAt,
      mode: input.mode,
      blocker: {
        reason: "blocked_by_custody",
        detail: "No custody-verified image entry was available for interpretation.",
      },
      candidates,
      calibration: accountCalibration({
        selection,
        candidates,
        heuristicEstimatedCostAud: input.heuristicEstimatedCostAud ?? 0,
      }),
    };
  }

  for (const entry of selection.selected) {
    const bytes = await input.readCustodyBytes(entry.custodyObjectPath as string);
    const result = await input.interpreter.interpret({
      bytes,
      mimeType: entry.mimeType,
      custodyObjectPath: entry.custodyObjectPath as string,
    });
    if (!result.ok) {
      selection.skipped.push({ entry, reason: `${result.reason}: ${result.detail}` });
      continue;
    }
    const built = buildCandidate({
      entry,
      interpretation: result.value,
      usage: result.usage,
      interpretationSource: "image_model",
      recordedAt: now().toISOString(),
    });
    if (!built.ok) {
      selection.skipped.push({ entry, reason: `${built.reason}: ${built.detail}` });
      continue;
    }
    candidates.push(built.candidate);
  }

  if (input.emit && input.mode !== "dry_run") {
    const rows = candidates
      .map(buildHistoricalEvent)
      .filter((r): r is NonNullable<typeof r> => r !== null)
      .map((r) => ({
        name: r.name,
        pillar: r.pillar,
        occurredAt: r.occurredAt,
        dedupKey: r.dedupKey,
        payload: r.payload,
      }));
    if (rows.length) await adminEmitEvents(rows);

    // A truthful CURRENT event about the run itself — never about the past.
    await adminEmitEvents({
      name: HISTORICAL_INGESTION_RUN_EVENT,
      pillar: "steward",
      payload: {
        batch_id: input.batchId,
        mode: input.mode,
        selected: selection.selected.length,
        accepted: rows.length,
      },
      dedupKey: `self_provenance.historical_run:${input.batchId}`,
    });
  }

  const completedAt = now().toISOString();
  return {
    kind: HISTORICAL_BATCH_KIND,
    batchId: input.batchId,
    startedAt,
    completedAt,
    mode: input.mode,
    blocker: null,
    candidates,
    calibration: accountCalibration({
      selection,
      candidates,
      heuristicEstimatedCostAud: input.heuristicEstimatedCostAud ?? 0,
    }),
  };
}
