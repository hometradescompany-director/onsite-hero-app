import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import ts from "typescript";
import { createAtlasQueryClient } from "./query-client";

function sources(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    return entry.isDirectory() ? sources(path) : /\.[tj]sx?$/.test(path) && !/\.(test|spec)\./.test(path) ? [path] : [];
  });
}

describe("Atlas hidden-tab polling policy", () => {
  it("sets refetchIntervalInBackground to false for every router cache", () => {
    const client = createAtlasQueryClient();
    expect(client.getDefaultOptions().queries?.refetchIntervalInBackground).toBe(false);
    expect(client.defaultQueryOptions({ queryKey: ["polling"], refetchInterval: 8_000 }).refetchIntervalInBackground).toBe(false);
    expect(createAtlasQueryClient()).not.toBe(client);
  });
  it("rejects any query override that enables background interval reads", () => {
    const violations: string[] = [];
    for (const path of sources("src")) {
      const file = ts.createSourceFile(path, readFileSync(path, "utf8"), ts.ScriptTarget.Latest, true);
      const visit = (node: ts.Node) => {
        if (ts.isPropertyAssignment(node) && node.name.getText(file).replace(/["']/g, "") === "refetchIntervalInBackground" && node.initializer.kind !== ts.SyntaxKind.FalseKeyword) {
          violations.push(path);
        }
        ts.forEachChild(node, visit);
      };
      visit(file);
    }
    expect(violations).toEqual([]);
  });
});