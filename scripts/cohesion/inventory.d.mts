export interface MigrationInventoryEntry {
  path: string;
  [key: string]: unknown;
}

export interface MigrationInventory {
  generated_from: {
    migration_count: number;
    shards: string[];
    [key: string]: unknown;
  };
  entries: MigrationInventoryEntry[];
  [key: string]: unknown;
}

export function loadMigrationInventory(rootDir: string): MigrationInventory;
