import { requireOptionalNativeModule } from "expo";
import type { RuntimeOperation } from "./local-runtime-contract";

export { OPERATIONS, parseObservation, type RuntimeObservation, type RuntimeOperation } from "./local-runtime-contract";

type NativeResult = { ok: true; body: string } | { ok: false; reason: string };
interface RuntimeNative {
  observe(operation: RuntimeOperation, token: string): Promise<NativeResult>;
}
export const AetherLocalRuntime = requireOptionalNativeModule<RuntimeNative>("AetherLocalRuntime");

