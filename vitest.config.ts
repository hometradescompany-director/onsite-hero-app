import { defineConfig } from "vitest/config";
import tsconfigPaths from "vite-tsconfig-paths";

// Test runner config. Kept separate from vite.config.ts so the app build never
// pulls in test-only plugins.
export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    environment: "node",
    include: ["src/**/*.{test,spec}.{ts,tsx}", "e2e/harness/locator.contract.test.ts"],
    reporters: process.env["CI"] ? ["default", "junit"] : ["default"],
    outputFile: { junit: "./test-results/junit.xml" },
    coverage: {
      provider: "v8",
      reporter: ["text-summary", "json-summary", "lcov"],
      reportsDirectory: "./coverage",
      // Only the guarded Steward Research logic is under coverage contract.
      include: ["src/modules/steward-research/lib/**/*.ts"],
      exclude: ["src/modules/steward-research/lib/**/*.functions.ts"],
      // Ratchet floor pinned to the current measured baseline. CI fails if
      // coverage drops below it; raise these numbers as coverage improves.
      thresholds: {
        lines: 89,
        functions: 81,
        statements: 84,
        branches: 74,

      },
    },
  },
});
