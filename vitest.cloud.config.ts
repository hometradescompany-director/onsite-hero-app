import { defineConfig } from "vitest/config";
import tsconfigPaths from "vite-tsconfig-paths";

// Coverage-gated runner for the Cloud module.
//
// Scope is deliberately narrow: the provider adapter suite plus the
// fail-classification / budget-ceiling enforcement and audit suites. These are
// the governed surfaces where a silent regression would let a refused call
// reach a provider or go unledgered, so CI runs them under a coverage ratchet
// and fails the build if either the tests or the coverage floor regress.
export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    environment: "node",
    include: [
      "src/modules/cloud/**/*.{test,spec}.{ts,tsx}",
      "src/modules/cloud/__tests__/**/*.{test,spec}.{ts,tsx}",
    ],
    reporters: process.env["CI"] ? ["default", "junit"] : ["default"],
    outputFile: { junit: "./test-results/cloud-junit.xml" },
    coverage: {
      provider: "v8",
      reporter: ["text-summary", "json-summary", "lcov"],
      reportsDirectory: "./coverage-cloud",
      include: [
        "src/modules/cloud/**/*.ts",
      ],
      exclude: [
        "src/modules/cloud/**/*.test.ts",
        "src/modules/cloud/**/*.functions.ts",
      ],
      // Ratchet floor pinned to the measured baseline. Raise as coverage grows;
      // never lower it to make a red build green.
      thresholds: {
        lines: 62,
        functions: 61,
        statements: 60,
        branches: 54,
      },
    },
  },
});
