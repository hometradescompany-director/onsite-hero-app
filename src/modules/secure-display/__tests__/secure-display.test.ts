import { describe, expect, it, vi } from "vitest";

import {
  createNativeSecureDisplayAdapter,
  secureDisplayPolicy,
  type NativeSecureDisplayBridge,
} from "../index";

describe("secure display policy", () => {
  it("protects Software Hub by default", () => {
    expect(
      secureDisplayPolicy({ path: "/more/software/library", product: "software" }),
    ).toBe("protect");
  });

  it("protects Diamond viewing surfaces but allows ordinary entry surfaces", () => {
    expect(
      secureDisplayPolicy({ path: "/more/diamond/findings/abc", product: "diamond" }),
    ).toBe("protect");
    expect(
      secureDisplayPolicy({ path: "/more/diamond/edit", product: "diamond" }),
    ).toBe("allow");
  });

  it("always protects secret entry even on otherwise capture-allowed products", () => {
    expect(
      secureDisplayPolicy({
        path: "/homeflow/settings",
        product: "homeflow",
        sensitivity: "secret_entry",
      }),
    ).toBe("protect");
  });

  it("does not force protection onto HomeFlow or Skills Foundry", () => {
    expect(secureDisplayPolicy({ path: "/homeflow", product: "homeflow" })).toBe("allow");
    expect(
      secureDisplayPolicy({ path: "/more/skills-foundry", product: "skills-foundry" }),
    ).toBe("allow");
  });

  it("lets World Weaver and Chess opt in without forcing them", () => {
    expect(
      secureDisplayPolicy({ path: "/more/world-weaver", product: "world-weaver" }),
    ).toBe("allow");
    expect(
      secureDisplayPolicy({
        path: "/more/world-weaver/private",
        product: "world-weaver",
        requestedMode: "protect",
      }),
    ).toBe("protect");
    expect(secureDisplayPolicy({ path: "/more/chess", product: "chess" })).toBe("allow");
  });
});

describe("native secure display adapter", () => {
  it("delegates protection only when the bridge advertises prevent_capture", async () => {
    const protect = vi.fn();
    const release = vi.fn();
    const bridge: NativeSecureDisplayBridge = {
      capabilities: () => ["prevent_capture"],
      protect,
      release,
    };
    const adapter = createNativeSecureDisplayAdapter(bridge);
    const surface = { path: "/more/software", product: "software" };

    const result = await adapter.protect(surface);
    expect(protect).toHaveBeenCalledWith("/more/software");
    expect(result.applied).toBe("protect");

    await adapter.release(surface);
    expect(release).toHaveBeenCalledWith("/more/software");
  });

  it("fails honestly when native prevention is unavailable", async () => {
    const bridge: NativeSecureDisplayBridge = {
      capabilities: () => ["detect_capture"],
      protect: vi.fn(),
      release: vi.fn(),
    };
    const adapter = createNativeSecureDisplayAdapter(bridge);
    const result = await adapter.protect({ path: "/more/software", product: "software" });

    expect(result.applied).toBe("detect");
    expect(bridge.protect).not.toHaveBeenCalled();
  });
});
