export const OPERATIONS = [
  { id: "runtime", label: "Node runtime" },
  { id: "atlas-doctor", label: "Atlas doctor" },
  { id: "hermes-map", label: "Hermes tool map" },
] as const;

export type RuntimeOperation = (typeof OPERATIONS)[number]["id"];

export interface RuntimeObservation {
  contract: "aether.local-runtime/v1";
  operation: RuntimeOperation;
  status: "observed" | "unavailable";
  payload: Record<string, unknown>;
  receipt: string;
  observedAt: string;
}

export function parseObservation(body: string, expected: RuntimeOperation): RuntimeObservation {
  const value: unknown = JSON.parse(body);
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid response");
  const record = value as Record<string, unknown>;
  if (
    record.contract !== "aether.local-runtime/v1" ||
    record.operation !== expected ||
    (record.status !== "observed" && record.status !== "unavailable") ||
    !record.payload || typeof record.payload !== "object" || Array.isArray(record.payload) ||
    typeof record.receipt !== "string" || !/^[0-9a-f-]{36}$/.test(record.receipt) ||
    typeof record.observedAt !== "string" || !Number.isFinite(Date.parse(record.observedAt))
  ) throw new Error("Unrecognised observation");
  return record as unknown as RuntimeObservation;
}
