import { describe, expect, it } from "vitest";

import { resolvePwaOutputDirectory, restrictPluginsToClient } from "../../../vite.config";

describe("PWA build configuration", () => {
  it("writes the service worker beside the production client assets", () => {
    expect(resolvePwaOutputDirectory({})).toBe(".output/public");
    expect(resolvePwaOutputDirectory({ LOVABLE_SANDBOX: "1" })).toBe("dist/client");
    expect(resolvePwaOutputDirectory({ DEV_SERVER__PROJECT_PATH: "/workspace" })).toBe(
      "dist/client",
    );
  });

  it("runs PWA plugins only for the client build environment", async () => {
    const [plugin] = restrictPluginsToClient([{ name: "pwa-test" }]);

    expect(await plugin?.applyToEnvironment?.({ name: "client" } as never)).toBe(true);
    expect(await plugin?.applyToEnvironment?.({ name: "ssr" } as never)).toBe(false);
    expect(await plugin?.applyToEnvironment?.({ name: "nitro" } as never)).toBe(false);
  });
});
