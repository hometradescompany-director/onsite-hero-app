import { defineConfig } from "vitest/config";
import tsconfigPaths from "vite-tsconfig-paths";

// Browser suites: Puppeteer-driven Chromium against the dev server.
// Kept apart from vitest.config.ts so unit runs never launch a browser.
const ci = !!process.env["CI"];

export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    environment: "node",
    include: ["e2e/**/*.spec.ts"],
    globalSetup: ["e2e/harness/global-setup.ts"],
    setupFiles: ["e2e/harness/setup.ts"],
    pool: "forks",
    maxWorkers: ci ? 2 : 3,
    testTimeout: 45_000,
    hookTimeout: 60_000,
    retry: ci ? 1 : 0,
    allowOnly: !ci,
    reporters: ci ? ["default", "junit"] : ["default"],
    outputFile: { junit: "./test-results/e2e-junit.xml" },
  },
});
