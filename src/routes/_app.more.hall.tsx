// Hall Manager — /more/hall
//
// The staff projection of the entity register: who is awake, who is dormant,
// who is held back until a stewardship place opens, and in what order the
// world arrives. Every change here emits an event, so the hall keeps its own
// timeline alongside the identities it governs.

import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import {
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  Globe2,
  Lock,
  Moon,
  Sparkles,
  Sun,
  Upload,
  Users,
  X,
} from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import {
  EmptyState,
  FilterBar,
  LoadingState,
  MetricCard,
  SearchBar,
  StatusPill,
} from "@/components/htc-ui";
import { cn } from "@/lib/utils";
import {
  bulkSetState,
  cancelReleaseWave,
  importCultureEntities,
  listHall,
  listHallCultures,
  listReleaseWaves,
  prepopulateContinuity,
  releaseWaveNow,
  scheduleReleaseWave,
  setEntityState,
} from "@/modules/companions/registry/hall.functions";
import {
  CULTURE_CSV_HEADER,
  parseCultureFile,
} from "@/modules/companions/registry/culture-file";
import {
  ENTITY_STATUSES,
  ENTITY_TIERS,
  type EntityStatus,
  type HallEntity,
  type ImportPreview,
} from "@/modules/companions/registry/hall.types";

export const Route = createFileRoute("/_app/more/hall")({
  component: HallManager,
  head: () => ({
    meta: [
      { title: "Hall Manager — Atlas companions" },
      {
        name: "description",
        content:
          "Govern the companion register: continuity numbers, tiers, active, dormant and held identities, culture imports and scheduled release waves.",
      },
      { property: "og:title", content: "Hall Manager — Atlas companions" },
      {
        property: "og:description",
        content: "Continuity numbers, tiers, held identities and scheduled culture waves.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

const STATUS_TONE: Record<EntityStatus, "success" | "muted" | "warning"> = {
  active: "success",
  dormant: "muted",
  held: "warning",
};

const STATUS_ICON: Record<EntityStatus, typeof Sun> = {
  active: Sun,
  dormant: Moon,
  held: Lock,
};

const PAGE_SIZE = 25;

function HallManager() {
  const queryClient = useQueryClient();

  const fetchHall = useServerFn(listHall);
  const fetchCultures = useServerFn(listHallCultures);
  const fetchWaves = useServerFn(listReleaseWaves);

  const [search, setSearch] = useState("");
  const [culture, setCulture] = useState("all");
  const [tier, setTier] = useState("all");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  const [importOpen, setImportOpen] = useState(false);

  const filters = useMemo(
    () => ({
      ...(search ? { search } : {}),
      ...(culture === "all" ? {} : { culture }),
      ...(tier === "all" ? {} : { tier }),
      ...(status === "all" ? {} : { status: status as EntityStatus }),
      page,
      pageSize: PAGE_SIZE,
    }),
    [search, culture, tier, status, page],
  );

  const hall = useQuery({
    queryKey: ["hall", filters],
    queryFn: () => fetchHall({ data: filters }),
  });
  const cultures = useQuery({ queryKey: ["hall-cultures"], queryFn: () => fetchCultures({}) });
  const waves = useQuery({ queryKey: ["hall-waves"], queryFn: () => fetchWaves({}) });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["hall"] });
    queryClient.invalidateQueries({ queryKey: ["hall-cultures"] });
    queryClient.invalidateQueries({ queryKey: ["hall-waves"] });
  };

  const updateEntity = useMutation({
    mutationFn: useServerFn(setEntityState),
    onSuccess: () => {
      refresh();
      toast.success("Identity updated");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const bulk = useMutation({
    mutationFn: useServerFn(bulkSetState),
    onSuccess: (res: { affected: number }) => {
      refresh();
      toast.success(`${res.affected} identities updated`);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const prepopulate = useMutation({
    mutationFn: useServerFn(prepopulateContinuity),
    onSuccess: (res: { seeded: { created: number; updated: number }; scheduled: number }) => {
      refresh();
      toast.success(
        `Seated ${res.seeded.created} new, updated ${res.seeded.updated}, scheduled ${res.scheduled} waves`,
      );
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const totals = useMemo(() => {
    const rows = cultures.data?.summary ?? [];
    const by = (s: EntityStatus) =>
      rows.filter((r) => r.status === s).reduce((sum, r) => sum + r.count, 0);
    return {
      all: rows.reduce((sum, r) => sum + r.count, 0),
      active: by("active"),
      dormant: by("dormant"),
      held: by("held"),
      cultures: new Set(rows.map((r) => r.culture)).size,
    };
  }, [cultures.data]);

  const cultureOptions = useMemo(() => {
    const blocks = cultures.data?.blocks ?? [];
    const counts = new Map<string, number>();
    for (const row of cultures.data?.summary ?? []) {
      counts.set(row.culture, (counts.get(row.culture) ?? 0) + row.count);
    }
    return [
      { value: "all", label: "All cultures", count: totals.all },
      ...blocks.map((b) => ({
        value: b.culture,
        label: b.label,
        count: counts.get(b.culture) ?? 0,
      })),
    ];
  }, [cultures.data, totals.all]);

  const rows = hall.data?.rows ?? [];
  const total = hall.data?.total ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div>
      <PageHeader
        title="Hall Manager"
        subtitle="Continuity numbers · tiers · active, dormant and held · culture waves"
      />

      <div className="px-4 pt-3 pb-24 space-y-5">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <MetricCard label="Identities" value={totals.all} icon={<Users className="h-4 w-4" />} />
          <MetricCard label="Awake" value={totals.active} tone="success" icon={<Sun className="h-4 w-4" />} />
          <MetricCard label="Dormant" value={totals.dormant} icon={<Moon className="h-4 w-4" />} />
          <MetricCard label="Held" value={totals.held} tone="warning" icon={<Lock className="h-4 w-4" />} />
        </div>

        <div className="glass flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
          <div>
            <p className="text-sm font-semibold">Prepopulate continuity</p>
            <p className="text-[12px] text-muted-foreground">
              Seats Atlas and Aaron first, then the Rainbow Serpent, then schedules the Hellenic
              hierarchy to arrive in waves.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setImportOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-border bg-secondary px-3 py-2 text-xs font-medium"
            >
              <Upload className="h-3.5 w-3.5" /> Load culture file
            </button>
            <button
              type="button"
              disabled={prepopulate.isPending}
              onClick={() => prepopulate.mutate({} as never)}
              className="inline-flex items-center gap-2 rounded-xl gradient-primary px-3 py-2 text-xs font-semibold text-primary-foreground shadow-glow disabled:opacity-60"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {prepopulate.isPending ? "Seating…" : "Prepopulate"}
            </button>
          </div>
        </div>

        <div className="space-y-3">
          <SearchBar
            value={search}
            onChange={(v) => {
              setSearch(v);
              setPage(1);
            }}
            placeholder="Search name, slug, house or code…"
          />
          <FilterBar
            options={cultureOptions}
            value={culture}
            onChange={(v) => {
              setCulture(v);
              setPage(1);
            }}
          />
          <div className="flex flex-wrap gap-2">
            <FilterBar
              options={[
                { value: "all", label: "All tiers" },
                ...ENTITY_TIERS.map((t) => ({ value: t, label: t })),
              ]}
              value={tier}
              onChange={(v) => {
                setTier(v);
                setPage(1);
              }}
            />
            <FilterBar
              options={[
                { value: "all", label: "Any state" },
                ...ENTITY_STATUSES.map((s) => ({ value: s, label: s })),
              ]}
              value={status}
              onChange={(v) => {
                setStatus(v);
                setPage(1);
              }}
            />
          </div>
        </div>

        {culture !== "all" ? (
          <div className="glass flex flex-wrap items-center gap-2 rounded-2xl p-3">
            <span className="text-[11px] uppercase tracking-wide text-muted-foreground">
              Whole culture
            </span>
            {ENTITY_STATUSES.map((s) => (
              <button
                key={s}
                type="button"
                disabled={bulk.isPending}
                onClick={() =>
                  bulk.mutate({
                    data: {
                      culture,
                      ...(tier === "all" ? {} : { tier }),
                      status: s,
                    },
                  })
                }
                className="rounded-lg border border-border bg-secondary px-2.5 py-1 text-[11px] font-medium capitalize disabled:opacity-60"
              >
                Set {s}
              </button>
            ))}
          </div>
        ) : null}

        {hall.isLoading ? (
          <LoadingState label="Reading the register…" />
        ) : hall.isError ? (
          <EmptyState title="The register could not be read" description={(hall.error as Error).message} />
        ) : rows.length === 0 ? (
          <EmptyState
            title="No identities match"
            description="Adjust the filters, or load a culture file to populate the hall."
          />
        ) : (
          <div className="glass divide-y divide-border/60 rounded-2xl">
            {rows.map((entity) => (
              <HallRow
                key={entity.id}
                entity={entity}
                busy={updateEntity.isPending}
                onChange={(patch) => updateEntity.mutate({ data: { id: entity.id, ...patch } })}
              />
            ))}
          </div>
        )}

        <div className="flex items-center justify-between text-[12px] text-muted-foreground">
          <span>
            {total} identities · page {page} of {pageCount}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1 disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" /> Prev
            </button>
            <button
              type="button"
              disabled={page >= pageCount}
              onClick={() => setPage((p) => Math.min(pageCount, p + 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1 disabled:opacity-40"
            >
              Next <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <WavesPanel
          waves={waves.data ?? []}
          loading={waves.isLoading}
          cultures={(cultures.data?.blocks ?? []).map((b) => b.culture)}
          onChanged={refresh}
        />
      </div>

      {importOpen ? <ImportDrawer onClose={() => setImportOpen(false)} onDone={refresh} /> : null}
    </div>
  );
}

function HallRow({
  entity,
  busy,
  onChange,
}: {
  entity: HallEntity;
  busy: boolean;
  onChange: (patch: { status?: EntityStatus; tier?: string }) => void;
}) {
  const Icon = STATUS_ICON[entity.status] ?? Moon;
  return (
    <div className="grid grid-cols-1 gap-2 p-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-[11px] tabular-nums text-primary">
            {entity.entityNumber}
          </span>
          <p className="truncate text-sm font-semibold">{entity.name}</p>
          <StatusPill tone={STATUS_TONE[entity.status] ?? "muted"}>
            <Icon className="h-3 w-3" /> {entity.status}
          </StatusPill>
        </div>
        <p className="truncate text-[11px] text-muted-foreground">
          {entity.entityCode} · {entity.culture} · {entity.house} — {entity.epithet}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {ENTITY_TIERS.map((t) => (
          <button
            key={t}
            type="button"
            disabled={busy || entity.tier === t}
            onClick={() => onChange({ tier: t })}
            className={cn(
              "rounded-lg border px-2 py-1 text-[11px] capitalize transition-colors",
              entity.tier === t
                ? "border-transparent gradient-primary text-primary-foreground"
                : "border-border bg-secondary text-muted-foreground hover:text-foreground",
            )}
          >
            {t}
          </button>
        ))}
        <span className="mx-1 h-4 w-px bg-border" />
        {ENTITY_STATUSES.map((s) => (
          <button
            key={s}
            type="button"
            disabled={busy || entity.status === s}
            onClick={() => onChange({ status: s })}
            className={cn(
              "rounded-lg border px-2 py-1 text-[11px] capitalize transition-colors",
              entity.status === s
                ? "border-transparent bg-foreground/10 text-foreground"
                : "border-border bg-secondary text-muted-foreground hover:text-foreground",
            )}
          >
            {s}
          </button>
        ))}
      </div>
    </div>
  );
}

function WavesPanel({
  waves,
  loading,
  cultures,
  onChanged,
}: {
  waves: Array<{
    id: string;
    label: string;
    culture: string;
    tier: string | null;
    targetStatus: EntityStatus;
    releaseAt: string;
    releasedAt: string | null;
    releasedCount: number;
    cancelledAt: string | null;
    notes: string;
  }>;
  loading: boolean;
  cultures: string[];
  onChanged: () => void;
}) {
  const [label, setLabel] = useState("");
  const [culture, setCulture] = useState(cultures[0] ?? "hellenic");
  const [tier, setTier] = useState("");
  const [targetStatus, setTargetStatus] = useState<EntityStatus>("active");
  const [releaseAt, setReleaseAt] = useState("");

  const schedule = useMutation({
    mutationFn: useServerFn(scheduleReleaseWave),
    onSuccess: () => {
      setLabel("");
      setReleaseAt("");
      onChanged();
      toast.success("Wave scheduled");
    },
    onError: (err: Error) => toast.error(err.message),
  });
  const cancel = useMutation({
    mutationFn: useServerFn(cancelReleaseWave),
    onSuccess: () => {
      onChanged();
      toast.success("Wave cancelled");
    },
    onError: (err: Error) => toast.error(err.message),
  });
  const releaseNow = useMutation({
    mutationFn: useServerFn(releaseWaveNow),
    onSuccess: (res: { released: number }) => {
      onChanged();
      toast.success(`${res.released} identities released`);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <section className="glass space-y-3 rounded-2xl p-4">
      <div className="flex items-center gap-2">
        <CalendarClock className="h-4 w-4 text-primary" />
        <h2 className="text-sm font-semibold">Release waves</h2>
      </div>
      <p className="text-[12px] text-muted-foreground">
        Cultures arrive over time rather than all at once. A wave sets every identity in its
        culture (and tier, if given) to a state when its moment comes.
      </p>

      {loading ? (
        <LoadingState label="Reading the schedule…" />
      ) : waves.length === 0 ? (
        <p className="text-[12px] text-muted-foreground">No waves scheduled yet.</p>
      ) : (
        <ul className="divide-y divide-border/60">
          {waves.map((wave) => (
            <li key={wave.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{wave.label}</p>
                <p className="text-[11px] text-muted-foreground">
                  {wave.culture}
                  {wave.tier ? ` · ${wave.tier}` : ""} → {wave.targetStatus} ·{" "}
                  {new Date(wave.releaseAt).toLocaleString()}
                  {wave.releasedAt ? ` · released ${wave.releasedCount}` : ""}
                  {wave.cancelledAt ? " · cancelled" : ""}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                {wave.releasedAt ? (
                  <StatusPill tone="success">released</StatusPill>
                ) : wave.cancelledAt ? (
                  <StatusPill tone="muted">cancelled</StatusPill>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => releaseNow.mutate({ data: { id: wave.id } })}
                      className="rounded-lg border border-border bg-secondary px-2 py-1 text-[11px]"
                    >
                      Release now
                    </button>
                    <button
                      type="button"
                      onClick={() => cancel.mutate({ data: { id: wave.id } })}
                      className="rounded-lg border border-border px-2 py-1 text-[11px] text-muted-foreground"
                    >
                      Cancel
                    </button>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="grid gap-2 sm:grid-cols-5">
        <input
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder="Wave label"
          className="h-9 rounded-lg border border-border bg-surface px-2 text-sm sm:col-span-2"
        />
        <input
          value={culture}
          onChange={(e) => setCulture(e.target.value)}
          placeholder="culture"
          list="hall-cultures"
          className="h-9 rounded-lg border border-border bg-surface px-2 text-sm"
        />
        <datalist id="hall-cultures">
          {cultures.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
        <input
          value={tier}
          onChange={(e) => setTier(e.target.value)}
          placeholder="tier (optional)"
          className="h-9 rounded-lg border border-border bg-surface px-2 text-sm"
        />
        <select
          value={targetStatus}
          onChange={(e) => setTargetStatus(e.target.value as EntityStatus)}
          className="h-9 rounded-lg border border-border bg-surface px-2 text-sm"
        >
          {ENTITY_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <input
          type="datetime-local"
          value={releaseAt}
          onChange={(e) => setReleaseAt(e.target.value)}
          className="h-9 rounded-lg border border-border bg-surface px-2 text-sm sm:col-span-2"
        />
        <button
          type="button"
          disabled={!label || !culture || !releaseAt || schedule.isPending}
          onClick={() =>
            schedule.mutate({
              data: {
                label,
                culture,
                tier: tier || null,
                targetStatus,
                releaseAt: new Date(releaseAt).toISOString(),
              },
            })
          }
          className="h-9 rounded-lg gradient-primary px-3 text-xs font-semibold text-primary-foreground disabled:opacity-50"
        >
          Schedule wave
        </button>
      </div>
    </section>
  );
}

function ImportDrawer({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [text, setText] = useState("");
  const [filename, setFilename] = useState("");
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [updateExisting, setUpdateExisting] = useState(true);
  const fileRef = useRef<HTMLInputElement>(null);

  const runImport = useMutation({
    mutationFn: useServerFn(importCultureEntities),
    onSuccess: (res: { created: number; updated: number; skipped: number; issues: unknown[] }) => {
      onDone();
      toast.success(
        `Created ${res.created}, updated ${res.updated}, skipped ${res.skipped}${
          res.issues.length ? `, ${res.issues.length} rejected` : ""
        }`,
      );
      if (!res.issues.length) onClose();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const check = (value: string, name: string) => {
    setPreview(parseCultureFile(value, name));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-background/70 p-0 backdrop-blur-sm sm:items-center sm:p-6">
      <div className="glass max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-t-2xl p-4 sm:rounded-2xl">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Globe2 className="h-4 w-4 text-primary" />
            <h2 className="text-sm font-semibold">Load a culture</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-lg p-1">
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="text-[12px] text-muted-foreground">
          CSV or JSON. Every row is validated before anything is written; rejected rows are listed
          with their reason. Existing slugs keep their continuity number.
        </p>
        <p className="mt-2 break-all rounded-lg bg-muted/40 p-2 font-mono text-[10px] text-muted-foreground">
          {CULTURE_CSV_HEADER}
        </p>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <input
            ref={fileRef}
            type="file"
            accept=".csv,.json,text/csv,application/json"
            className="hidden"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              const content = await file.text();
              setText(content);
              setFilename(file.name);
              check(content, file.name);
            }}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-xl border border-border bg-secondary px-3 py-2 text-xs font-medium"
          >
            <Upload className="h-3.5 w-3.5" /> Choose file
          </button>
          {filename ? <span className="text-[11px] text-muted-foreground">{filename}</span> : null}
          <label className="ml-auto flex items-center gap-2 text-[11px] text-muted-foreground">
            <input
              type="checkbox"
              checked={updateExisting}
              onChange={(e) => setUpdateExisting(e.target.checked)}
            />
            Update identities that already exist
          </label>
        </div>

        <textarea
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setPreview(null);
          }}
          onBlur={() => text && check(text, filename)}
          rows={8}
          placeholder="…or paste the culture file here"
          className="mt-3 w-full rounded-xl border border-border bg-surface p-2 font-mono text-[11px]"
        />

        {preview ? (
          <div className="mt-3 space-y-2">
            <div className="flex flex-wrap gap-2">
              <StatusPill tone="success">{preview.valid.length} ready</StatusPill>
              {preview.issues.length ? (
                <StatusPill tone="danger">{preview.issues.length} rejected</StatusPill>
              ) : null}
            </div>
            {preview.issues.length ? (
              <ul className="max-h-40 overflow-y-auto rounded-lg bg-muted/30 p-2 text-[11px] text-muted-foreground">
                {preview.issues.map((issue, i) => (
                  <li key={i}>
                    line {issue.line}: {issue.reason}
                    {issue.raw ? ` (${issue.raw})` : ""}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}

        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => check(text, filename)}
            disabled={!text}
            className="rounded-xl border border-border bg-secondary px-3 py-2 text-xs font-medium disabled:opacity-50"
          >
            Validate
          </button>
          <button
            type="button"
            disabled={!preview?.valid.length || runImport.isPending}
            onClick={() =>
              runImport.mutate({ data: { rows: preview!.valid, updateExisting } })
            }
            className="rounded-xl gradient-primary px-3 py-2 text-xs font-semibold text-primary-foreground shadow-glow disabled:opacity-50"
          >
            {runImport.isPending ? "Loading…" : `Load ${preview?.valid.length ?? 0} identities`}
          </button>
        </div>
      </div>
    </div>
  );
}
