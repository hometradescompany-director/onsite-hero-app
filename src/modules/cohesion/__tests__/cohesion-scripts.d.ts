declare module "../../../../scripts/cohesion/inventory.mjs" {
  export function loadMigrationInventory(rootDir: string): unknown;
}

declare module "../../../../scripts/cohesion/validate.mjs" {
  export function validateBaseline(input: Record<string, unknown>): {
    ok: boolean;
    errors: Array<{ code: string; message: string; ref?: string }>;
    metrics: Record<string, number>;
  };
}

declare module "../../../../scripts/cohesion/dashboard.mjs" {
  export function renderDashboard(
    result: Record<string, unknown>,
    baseline: Record<string, unknown>,
  ): string;
}
