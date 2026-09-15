// Atlas Secure Display — provider-neutral capture-protection capability.
//
// Atlas owns the intent and policy. Platform-specific shells own the mechanism.
// A browser implementation must never claim OS-level screenshot prevention.

export type SecureDisplayCapability =
  | "prevent_capture"
  | "detect_capture"
  | "obscure_background";

export type SecureDisplayMode = "allow" | "detect" | "protect";

export type SecureDisplaySensitivity =
  | "ordinary"
  | "confidential"
  | "secret_entry";

export interface SecureDisplaySurface {
  path: string;
  product: string;
  sensitivity?: SecureDisplaySensitivity;
  /** A product may request stricter behaviour without changing global policy. */
  requestedMode?: SecureDisplayMode;
}

export interface SecureDisplayReceipt {
  adapterId: string;
  path: string;
  requested: SecureDisplayMode;
  applied: SecureDisplayMode;
  capabilities: readonly SecureDisplayCapability[];
  reason: string;
  at: string;
}

export interface CaptureEvent {
  path: string;
  at: string;
  source: "platform" | "browser" | "unknown";
}

export interface SecureDisplayAdapter {
  readonly id: string;
  readonly platform: string;
  readonly capabilities: readonly SecureDisplayCapability[];
  protect(surface: SecureDisplaySurface): Promise<SecureDisplayReceipt>;
  release(surface: SecureDisplaySurface): Promise<SecureDisplayReceipt>;
  detect?(surface: SecureDisplaySurface, onCapture: (event: CaptureEvent) => void): () => void;
}

export interface NativeSecureDisplayBridge {
  capabilities(): readonly SecureDisplayCapability[];
  protect(path: string): Promise<void> | void;
  release(path: string): Promise<void> | void;
  subscribeCapture?(handler: (event: { at?: string }) => void): () => void;
}

declare global {
  interface Window {
    __ATLAS_SECURE_DISPLAY__?: NativeSecureDisplayBridge;
  }
}

const SOFTWARE_HUB = /^\/more\/software(?:\/|$)/;
const DIAMOND_HUB = /^\/more\/diamond(?:\/|$)/;
const HOMEFLOW = /^\/homeflow(?:\/|$)/;
const WORLD_WEAVER = /^\/more\/world-weaver(?:\/|$)/;
const CHESS = /^\/more\/(?:alice-)?chess(?:\/|$)/;
const SKILLS_FOUNDRY = /^\/more\/skills(?:-foundry)?(?:\/|$)/;

/**
 * Canonical route policy. Protection is a surface decision, never a product-wide
 * inheritance rule. Secret entry overrides ordinary form behaviour.
 */
export function secureDisplayPolicy(surface: SecureDisplaySurface): SecureDisplayMode {
  if (surface.sensitivity === "secret_entry") return "protect";
  if (surface.requestedMode) return surface.requestedMode;

  if (HOMEFLOW.test(surface.path)) return "allow";
  if (SKILLS_FOUNDRY.test(surface.path)) return "allow";

  if (SOFTWARE_HUB.test(surface.path)) return "protect";

  if (DIAMOND_HUB.test(surface.path)) {
    // Diamond's user-facing hub may protect displayed findings/receipts, but
    // ordinary data-entry surfaces stay capture-allowed unless classified as
    // secret entry by the caller.
    if (/\/(?:new|create|edit|input|form)(?:\/|$)/.test(surface.path)) return "allow";
    return "protect";
  }

  // World Weaver and Chess are allowed to opt in, but protection is not forced.
  if (WORLD_WEAVER.test(surface.path) || CHESS.test(surface.path)) return "allow";

  return "allow";
}

function receipt(
  adapter: SecureDisplayAdapter,
  surface: SecureDisplaySurface,
  requested: SecureDisplayMode,
  applied: SecureDisplayMode,
  reason: string,
): SecureDisplayReceipt {
  return {
    adapterId: adapter.id,
    path: surface.path,
    requested,
    applied,
    capabilities: adapter.capabilities,
    reason,
    at: new Date().toISOString(),
  };
}

/**
 * Browser adapter: honest best effort only. It can obscure Atlas while the tab
 * is backgrounded, but it cannot prevent foreground OS screenshots and never
 * claims that it can.
 */
export function createBrowserSecureDisplayAdapter(): SecureDisplayAdapter {
  let removeVisibilityListener: (() => void) | null = null;

  function clearBrowserObscure() {
    removeVisibilityListener?.();
    removeVisibilityListener = null;
    if (typeof document !== "undefined") {
      delete document.documentElement.dataset.atlasSecureDisplay;
      document.documentElement.style.removeProperty("visibility");
    }
  }

  const adapter: SecureDisplayAdapter = {
    id: "secure-display.browser.v1",
    platform: "browser",
    capabilities: ["obscure_background"],
    async protect(surface) {
      clearBrowserObscure();
      if (typeof document !== "undefined") {
        document.documentElement.dataset.atlasSecureDisplay = "best-effort";
        const update = () => {
          if (document.visibilityState === "hidden") {
            document.documentElement.style.setProperty("visibility", "hidden");
          } else {
            document.documentElement.style.removeProperty("visibility");
          }
        };
        document.addEventListener("visibilitychange", update);
        removeVisibilityListener = () => document.removeEventListener("visibilitychange", update);
        update();
      }
      return receipt(
        adapter,
        surface,
        "protect",
        "allow",
        "Browser cannot enforce OS capture prevention; only background obscuring is available.",
      );
    },
    async release(surface) {
      clearBrowserObscure();
      return receipt(adapter, surface, "allow", "allow", "Secure-display request released.");
    },
  };
  return adapter;
}

/** Native-shell adapter. Android/iOS/desktop shells may implement the bridge. */
export function createNativeSecureDisplayAdapter(
  bridge: NativeSecureDisplayBridge,
): SecureDisplayAdapter {
  const capabilities = [...bridge.capabilities()];
  const adapter: SecureDisplayAdapter = {
    id: "secure-display.native-bridge.v1",
    platform: "native-bridge",
    capabilities,
    async protect(surface) {
      if (!capabilities.includes("prevent_capture")) {
        return receipt(
          adapter,
          surface,
          "protect",
          capabilities.includes("detect_capture") ? "detect" : "allow",
          "Native bridge does not advertise prevent_capture.",
        );
      }
      await bridge.protect(surface.path);
      return receipt(adapter, surface, "protect", "protect", "Native capture prevention applied.");
    },
    async release(surface) {
      await bridge.release(surface.path);
      return receipt(adapter, surface, "allow", "allow", "Native capture prevention released.");
    },
    detect:
      bridge.subscribeCapture && capabilities.includes("detect_capture")
        ? (surface, onCapture) =>
            bridge.subscribeCapture!((event) =>
              onCapture({
                path: surface.path,
                at: event.at ?? new Date().toISOString(),
                source: "platform",
              }),
            )
        : undefined,
  };
  return adapter;
}

export function resolveSecureDisplayAdapter(): SecureDisplayAdapter {
  if (typeof window !== "undefined" && window.__ATLAS_SECURE_DISPLAY__) {
    return createNativeSecureDisplayAdapter(window.__ATLAS_SECURE_DISPLAY__);
  }
  return createBrowserSecureDisplayAdapter();
}

/**
 * Apply policy for one surface and return cleanup. This is intentionally tiny so
 * AppShell can bind route transitions without owning platform-specific code.
 */
export function applySecureDisplayForSurface(
  adapter: SecureDisplayAdapter,
  surface: SecureDisplaySurface,
  onReceipt?: (receipt: SecureDisplayReceipt) => void,
): () => void {
  const mode = secureDisplayPolicy(surface);
  let cancelled = false;

  const run = mode === "protect" ? adapter.protect(surface) : adapter.release(surface);
  void run.then((result) => {
    if (!cancelled) onReceipt?.(result);
  });

  return () => {
    cancelled = true;
    if (mode === "protect") void adapter.release(surface);
  };
}
