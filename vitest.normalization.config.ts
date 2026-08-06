import { defineConfig } from "vitest/config";
import tsconfigPaths from "vite-tsconfig-paths";

// Normalization / equivalence gate for the BigQuery read-only guard.
//
// Scope is deliberately three files: the general normalization suite, the
// BigQuery-specific syntax suite, and the property fuzz suite. All three ask
// the same question — does a formatting-only change move a statement across
// the policy boundary — so a regression in any of them means the same defect.
//
// No coverage here on purpose: this gate is about verdict equivalence, and the
// broader Cloud coverage ratchet already lives in vitest.cloud.config.ts.
export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    environment: "node",
    include: [
      "src/modules/cloud/providers/read-only-normalization.test.ts",
      "src/modules/cloud/providers/read-only-bigquery-syntax.test.ts",
      "src/modules/cloud/providers/read-only-fuzz.test.ts",
      "src/modules/cloud/providers/read-only-unicode.test.ts",
      "src/modules/cloud/providers/read-only-transform-fuzz.test.ts",
      "src/modules/cloud/providers/read-only-unicode-forms.test.ts",
      "src/modules/cloud/providers/read-only-bidi.test.ts",
      "src/modules/cloud/providers/read-only-confusables.test.ts",
      "src/modules/cloud/providers/read-only-comments-whitespace.test.ts",
      "src/modules/cloud/providers/read-only-unicode-fuzz.test.ts",
    ],
    reporters: process.env["CI"] ? ["default", "junit"] : ["default", "junit"],
    outputFile: { junit: "./test-results/normalization-junit.xml" },
  },
});
