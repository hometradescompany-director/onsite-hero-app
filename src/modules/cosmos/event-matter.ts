import type { OrbitEventRow } from '../../lib/cosmos-orbit-events.server';

/** Geometry-free event matter. No ledger, identity creation or causal inference. */
export function projectOrbitMatter(rows: readonly OrbitEventRow[]) {
  if (rows.length > 5000) throw new Error('Event matter source bound exceeded');
  const seen = new Set<string>();
  const atoms = rows.map((row) => {
    if (!row.id || seen.has(row.id) || !Number.isFinite(Date.parse(row.occurred_at))) {
      throw new Error('Invalid event matter identity or time');
    }
    seen.add(row.id);
    return {
      id: row.id,
      type: row.name,
      domainRef: row.pillar,
      subjectKind: row.cell_kind,
      subjectRef: row.cell_id,
      actorRef: row.actor_user_id,
      occurredAt: row.occurred_at,
      recordedAt: null,
      source: { store: 'system_events' as const, eventId: row.id },
    };
  }).sort((a, b) => Date.parse(a.occurredAt) - Date.parse(b.occurredAt) || a.id.localeCompare(b.id));
  const groups = new Map<string, { subjectKind: string; subjectRef: string; eventIds: string[]; meaning: 'same_subject_not_causation' }>();
  const unboundEventIds: string[] = [];
  for (const atom of atoms) {
    if (!atom.subjectKind || !atom.subjectRef) { unboundEventIds.push(atom.id); continue; }
    const key = JSON.stringify([atom.subjectKind, atom.subjectRef]);
    if (!groups.has(key)) groups.set(key, { subjectKind: atom.subjectKind, subjectRef: atom.subjectRef, eventIds: [], meaning: 'same_subject_not_causation' });
    groups.get(key)!.eventIds.push(atom.id);
  }
  return {
    contract: 'atlas-event-matter/v0' as const,
    atoms,
    subjectGroups: [...groups.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([, group]) => group),
    unboundEventIds,
    bonds: [] as readonly never[],
    absences: { recordingTime: 'not_selected_by_source', causalLinks: 'not_selected_by_source' },
    scope: 'provided_authenticated_orbit_rows',
    grantsAuthority: false,
  };
}
