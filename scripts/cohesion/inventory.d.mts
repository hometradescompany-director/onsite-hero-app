// Ambient types for the migration-inventory shard loader (plain .mjs, consumed by tests).
export interface MigrationInventory {
  generated_from: Record<string, unknown> & {
    migration_count: number;
    shards: string[];
  };
  entries: Record<string, unknown>[];
  [key: string]: unknown;
}

export function loadMigrationInventory(rootDir: string): MigrationInventory;
