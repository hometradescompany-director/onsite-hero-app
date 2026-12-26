import { readFileSync } from "node:fs";
import ts from "typescript";
import { resolve, dirname } from "node:path";
import { describe, expect, it } from "vitest";
import { buildAtlasHome } from "../model.server";
import { applyObservations } from "../model";

// Follow every runtime import (also re-exports/dynamic imports); skip types.
// This verifies the rendering graph, not just its immediate imports.
function dependencies(entry: string, seen = new Set<string>()): Set<string> {
  const file = resolve(entry);
  if (seen.has(file)) return seen;
  seen.add(file);
  const src = readFileSync(file, "utf8");
  // Compiled server-function imports are RPC stubs, not a runtime graph edge.
  if (file.endsWith(".functions.ts")) return seen;
  const ast = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true);
  const imports: string[] = [];
  function visit(node: ts.Node) {
    if (ts.isImportDeclaration(node) && !node.importClause?.isTypeOnly && ts.isStringLiteral(node.moduleSpecifier)) {
      const bindings = node.importClause?.namedBindings;
      const onlyTypes = bindings && ts.isNamedImports(bindings) && !node.importClause?.name && bindings.elements.every(e => e.isTypeOnly);
      if (!onlyTypes) imports.push(node.moduleSpecifier.text);
    }
    if (ts.isExportDeclaration(node) && !node.isTypeOnly && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) imports.push(node.moduleSpecifier.text);
    if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword && node.arguments[0] && ts.isStringLiteral(node.arguments[0])) imports.push(node.arguments[0].text);
    ts.forEachChild(node, visit);
  }
  visit(ast);
  for (const name of imports) {
    if (!name.startsWith(".") && !name.startsWith("@/")) continue;
    const base = name.startsWith("@/") ? resolve("src", name.slice(2)) : resolve(dirname(file), name);
    let target: string | undefined;
    for (const suffix of ["", ".ts", ".tsx", "/index.ts", "/index.tsx"]) {
      try { readFileSync(base + suffix); target = base + suffix; break; } catch { /* next candidate */ }
    }
    if (target && /\.tsx?$/.test(target)) dependencies(target, seen);
  }
  return seen;
}

describe("Atlas overview browser boundary", () => {
  it.each(["src/routes/atlas.index.tsx", "src/atlas/home/home-query.ts", "src/atlas/home/live.ts", "src/components/atlas/home/AtlasHomeViews.tsx", "src/components/atlas/home/AtlasSpatialStage.tsx"])("%s cannot reach declarations or the builder", (entry) => {
    const graph = [...dependencies(entry)].map(f => f.replace(resolve(".") + "/", ""));
    for (const privateFile of ["src/atlas/home/model.server.ts", "src/atlas/manifest.ts", "src/modules/consoles/manifest.ts", "src/modules/software/registry.ts"]) {
      expect(graph).not.toContain(privateFile);
    }
  });
  it("the overview route reads through the server function, not the builder", () => {
    const src = readFileSync("src/routes/atlas.index.tsx", "utf8");
    expect(src).toContain("useServerFn(getAtlasHome)");
    expect(src).not.toMatch(/buildAtlasHome|model\.server|INDUSTRY_HUBS|CONSOLE_MANIFEST/);
    expect(src).toContain("queryKey: atlasHomeQueryKey(userId)");
    expect(src).toContain("...ATLAS_HOME_QUERY_POLICY");
    expect(src).toContain("forgetOtherAtlasHomes(queryClient, userId)");
    expect(src).toContain("visibleAtlasHome(userId, query)");
    expect(src).not.toMatch(/query\.data/);
  });
  it("the server read imports the builder only inside the handler, after the checks", () => {
    const src = readFileSync("src/atlas/home/home.functions.ts", "utf8");
    expect(src).not.toMatch(/^import .*model\.server/m);
    const lastRefusal = src.lastIndexOf("throw new Error(REFUSAL)");
    expect(lastRefusal).toBeGreaterThan(0);
    expect(src.indexOf('await import("./model.server")')).toBeGreaterThan(lastRefusal);
  });
  it("local observations never change the server-declared model", () => {
    const declared = buildAtlasHome();
    const before = JSON.stringify(declared);
    const overlaid = applyObservations(declared, [{ id: "test", objectId: declared.root.id, source: "local test", at: 1, standing: "unknown" }]);
    expect(overlaid.root.standing).toBe("unknown");
    expect(JSON.stringify(declared)).toBe(before);
    expect(buildAtlasHome()).toEqual(declared);
  });
});
