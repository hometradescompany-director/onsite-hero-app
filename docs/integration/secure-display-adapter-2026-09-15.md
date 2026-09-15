# Secure Display adapter — 2026-09-15

## Intent

Atlas owns the `secure-display` capability as a provider-neutral contract.
Platform shells own the mechanism used to satisfy it. Product code declares a
surface policy; it does not call Android, iOS or desktop APIs directly.

## Capability contract

`src/modules/secure-display/index.ts` defines:

- `prevent_capture` — the platform can actually prevent capture for the active
  protected surface;
- `detect_capture` — the platform can report a capture event;
- `obscure_background` — best-effort hiding when Atlas is backgrounded;
- modes `allow`, `detect`, `protect`;
- an explicit native bridge, `window.__ATLAS_SECURE_DISPLAY__`, for packaged
  Android/iOS/desktop shells.

The browser adapter never claims OS-level screenshot prevention. It only hides
the document while backgrounded and returns a receipt stating that foreground
capture prevention is unavailable.

## Surface policy

Protection is route/surface scoped, never inherited merely because a product is
considered sensitive.

- Software Hub: protected by default.
- Diamond hub viewing surfaces: protected by default.
- Diamond ordinary create/edit/input/form surfaces: capture allowed so normal
  user entry is not globally blocked.
- Secret entry: always protected, including credentials, recovery material,
  private keys and equivalent sensitive input.
- HomeFlow: capture allowed by default.
- Skills Foundry: capture allowed by default.
- World Weaver and Chess: capture allowed by default but may opt in per surface.

This preserves the distinction requested by the product boundary: Diamond may
protect the user-facing hub without treating every information-entry state as a
secure-display state.

## AppShell integration

`AppShell` resolves the available adapter on every route transition and applies
policy for the active surface. Leaving a protected surface releases the request.

A native shell can provide real enforcement without changing Atlas routes by
injecting a bridge implementing:

```ts
interface NativeSecureDisplayBridge {
  capabilities(): readonly SecureDisplayCapability[];
  protect(path: string): Promise<void> | void;
  release(path: string): Promise<void> | void;
  subscribeCapture?(handler: (event: { at?: string }) => void): () => void;
}
```

On Android, the bridge may map `protect`/`release` to the platform secure-window
primitive and optionally map capture detection where supported. Other platforms
can provide equivalent implementations. Unsupported capability must remain
explicitly unsupported rather than simulated.

## Security rule

A request for `protect` is not evidence that protection succeeded. The receipt's
`applied` mode and advertised capabilities are the authoritative result for that
adapter invocation.
