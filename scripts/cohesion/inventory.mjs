import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const BASE_FILE = 'inventory.json'
const CONTINUATION_PREFIX = 'inventory-continuation-'

function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'))
}

function inventoryFiles(rootDir) {
  const directory = join(rootDir, 'mem', 'migrations')
  const continuations = readdirSync(directory)
    .filter(
      (name) =>
        name.startsWith(CONTINUATION_PREFIX) && name.endsWith('.json'),
    )
    .sort()

  return [BASE_FILE, ...continuations]
}

/**
 * Project the append-only migration inventory shards as one logical inventory.
 *
 * The historical base record is intentionally left immutable. New observed
 * migrations are recorded in dated continuation shards, preserving when the
 * evidence entered Atlas while keeping validation over one logical corpus.
 */
export function loadMigrationInventory(rootDir) {
  const directory = join(rootDir, 'mem', 'migrations')
  const files = inventoryFiles(rootDir)
  const shards = files.map((name) => ({ name, value: readJson(join(directory, name)) }))
  const base = shards[0]?.value

  if (!base) {
    throw new Error('Migration inventory base is missing.')
  }

  const entries = shards.flatMap(({ value }) =>
    Array.isArray(value?.entries) ? value.entries : [],
  )

  return {
    ...base,
    generated_from: {
      ...base.generated_from,
      migration_count: entries.length,
      shards: files,
    },
    entries,
  }
}
