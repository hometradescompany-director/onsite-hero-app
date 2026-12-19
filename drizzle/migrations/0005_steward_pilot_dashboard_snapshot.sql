CREATE OR REPLACE FUNCTION public.steward_pilot_db_snapshot()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT jsonb_build_object(
    'captured_at', now(),
    'db_counters', (
      SELECT jsonb_build_object(
        'commits', xact_commit,
        'rollbacks', xact_rollback,
        'tup_returned', tup_returned,
        'tup_fetched', tup_fetched,
        'tup_inserted', tup_inserted,
        'tup_updated', tup_updated,
        'tup_deleted', tup_deleted,
        'numbackends', numbackends,
        'stats_reset', stats_reset
      )
      FROM pg_catalog.pg_stat_database
      WHERE datname = current_database()
    ),
    'system_events_table', (
      SELECT jsonb_build_object(
        'seq_scan', seq_scan,
        'idx_scan', idx_scan,
        'n_tup_ins', n_tup_ins,
        'n_tup_upd', n_tup_upd,
        'n_tup_del', n_tup_del
      )
      FROM pg_catalog.pg_stat_user_tables
      WHERE schemaname = 'public' AND relname = 'system_events'
    ),
    'feed_statement_calls', (
      SELECT jsonb_build_object(
        'calls', coalesce(sum(calls), 0),
        'total_exec_time_ms', round(coalesce(sum(total_exec_time), 0)::numeric, 3)
      )
      FROM extensions.pg_stat_statements
      WHERE query ILIKE '%system_events%' AND query ILIKE '%occurred_at%'
    )
  );
$$;

REVOKE EXECUTE ON FUNCTION public.steward_pilot_db_snapshot() FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.steward_pilot_db_snapshot() TO service_role;

INSERT INTO public.system_events (name, pillar, cell_kind, cell_id, payload, occurred_at, dedup_key)
SELECT
  'steward.pilot.measured',
  'steward',
  'steward_pilot',
  'steward-mini-feed',
  jsonb_build_object(
    'window', jsonb_build_object(
      'start', '2026-11-19T00:00:00Z',
      'end', '2026-11-25T23:45:02Z',
      'label', 'Baseline (19–25 Nov)'
    ),
    'db_counters', jsonb_build_object(
      'commits', 43592,
      'rollbacks', 601,
      'tup_returned', 4145700,
      'tup_fetched', 355939,
      'tup_inserted', 98,
      'tup_updated', 23,
      'tup_deleted', 13,
      'numbackends', 8,
      'stats_reset', null
    ),
    'system_events_table', jsonb_build_object(
      'seq_scan', 0,
      'idx_scan', 1,
      'n_tup_ins', 0,
      'n_tup_upd', 0,
      'n_tup_del', 0
    ),
    'feed_statement_calls', jsonb_build_object(
      'calls', 1,
      'total_exec_time_ms', 21.615
    ),
    'run_credits_by_meter', jsonb_build_object(
      'database', 5.07289308,
      'functions', 0.18615275,
      'network', 0.006514512,
      'storage', 0.000964308,
      'realtime', null,
      'total', 5.26652465,
      'database_instance_hours', 74.05,
      'note', 'requested credits, not savings'
    ),
    'source', 'pilot-doc-backfill',
    'recorded_by', 'pilot-baseline'
  ),
  '2026-11-25T23:46:07Z'::timestamptz,
  'steward.pilot.measured:2026-11-25T23:46:07Z'
WHERE NOT EXISTS (
  SELECT 1 FROM public.system_events WHERE dedup_key = 'steward.pilot.measured:2026-11-25T23:46:07Z'
);

INSERT INTO public.system_events (name, pillar, cell_kind, cell_id, payload, occurred_at, dedup_key)
SELECT
  'steward.pilot.measured',
  'steward',
  'steward_pilot',
  'steward-mini-feed',
  jsonb_build_object(
    'window', jsonb_build_object(
      'start', '2026-11-19T00:00:00Z',
      'end', '2026-11-25T23:55:02Z',
      'label', 'Post-pilot recheck (25 Nov)'
    ),
    'db_counters', jsonb_build_object(
      'commits', 44134,
      'rollbacks', 605,
      'tup_returned', 4792084,
      'tup_fetched', 521396,
      'tup_inserted', 238,
      'tup_updated', 42,
      'tup_deleted', 13,
      'numbackends', 8,
      'stats_reset', null
    ),
    'system_events_table', jsonb_build_object(
      'seq_scan', 0,
      'idx_scan', 17,
      'n_tup_ins', 2,
      'n_tup_upd', 0,
      'n_tup_del', 0
    ),
    'feed_statement_calls', jsonb_build_object(
      'calls', 17,
      'total_exec_time_ms', 43.095
    ),
    'run_credits_by_meter', jsonb_build_object(
      'database', 5.08837692,
      'functions', 0.18615275,
      'network', 0.006514512,
      'storage', 0.000964308,
      'realtime', null,
      'total', 5.28200849,
      'database_instance_hours', 74.45,
      'note', 'requested credits, not savings'
    ),
    'source', 'pilot-doc-backfill',
    'recorded_by', 'pilot-recheck'
  ),
  '2026-11-25T23:54:58Z'::timestamptz,
  'steward.pilot.measured:2026-11-25T23:54:58Z'
WHERE NOT EXISTS (
  SELECT 1 FROM public.system_events WHERE dedup_key = 'steward.pilot.measured:2026-11-25T23:54:58Z'
);