/**
 * Slice 0: this handset's own sensors, read through a small Android module.
 * `AetherSensors` is null wherever that module is not in the installed build
 * (Quick view, iPhone, an older install). There is no synthetic fallback here:
 * a build without the module reports "unavailable", never invented readings.
 */
import { requireOptionalNativeModule } from "expo";

export interface SensorDescriptor {
  name: string;
  vendor: string;
  type: number;
  stringType: string;
  version: number;
  maximumRange: number;
  resolution: number;
  powerMilliamp: number;
  minDelayUs: number;
  maxDelayUs: number;
  reportingMode: number;
  isWakeUp: boolean;
}

export interface SampleBatch {
  /** Hardware timestamps, nanoseconds on Android's monotonic elapsedRealtime clock. */
  t: number[];
  /** Flat values, `width` per sample, in the sensor's SI unit (µT for the magnetic field). */
  v: number[];
  width: number;
}

export interface NativeStats {
  nativeCount: number;
  firstTimestampNs: number;
  lastTimestampNs: number;
  nonMonotonic: number;
  nowElapsedRealtimeNs: number;
  sessionNoticeRunning: boolean;
}

export interface DeviceInfo {
  manufacturer: string;
  model: string;
  androidRelease: string;
  apiLevel: number;
}

type Outcome = { ok: boolean; reason: string | null };

interface AetherSensorsNative {
  listSensors(): SensorDescriptor[];
  start(type: number, periodUs: number): Outcome & { sensorName?: string; width?: number };
  stop(): void;
  stats(): NativeStats;
  device(): DeviceInfo;
  startSessionNotice(): Outcome;
  stopSessionNotice(): boolean;
  addListener(event: "onSamples", listener: (batch: SampleBatch) => void): { remove(): void };
  addListener(event: "onAccuracy", listener: (e: { accuracy: number; sensorName: string }) => void): { remove(): void };
}

export const AetherSensors = requireOptionalNativeModule<AetherSensorsNative>("AetherSensors");

/** Android `Sensor.TYPE_*` constants used in slice 0. */
export const SENSOR_TYPE = {
  magneticField: 2,
  magneticFieldUncalibrated: 14,
} as const;
