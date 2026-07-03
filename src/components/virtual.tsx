// HTC Hub — TanStack Virtual reusable primitives.
// Use for any list/grid/table with >200 items or unbounded growth
// (materials, cost_history, system_events, knowledge_graph_edges, etc.).
//
// Design goals:
//   - render only visible items + overscan
//   - dynamic row/card heights via measureElement
//   - sticky headers/action bars remain owned by the caller
//   - empty/loading/error states are first-class props
//   - scroll container is owned here; keep parent layout simple

import * as React from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { cn } from "@/lib/utils";
import { EmptyState, LoadingState } from "@/components/htc-ui";

interface VirtualBaseProps<T> {
  items: T[];
  getKey: (item: T, index: number) => string | number;
  estimateSize?: number;
  overscan?: number;
  height?: number | string; // scroll container height
  className?: string;
  loading?: boolean;
  error?: unknown;
  emptyTitle?: string;
  emptyDescription?: React.ReactNode;
  emptyAction?: React.ReactNode;
}

function StateWrapper({
  loading,
  error,
  isEmpty,
  emptyTitle,
  emptyDescription,
  emptyAction,
  children,
}: {
  loading?: boolean;
  error?: unknown;
  isEmpty: boolean;
  emptyTitle?: string;
  emptyDescription?: React.ReactNode;
  emptyAction?: React.ReactNode;
  children: React.ReactNode;
}) {
  if (loading) return <LoadingState />;
  if (error) {
    const msg = error instanceof Error ? error.message : String(error);
    return (
      <div className="rounded-2xl border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
        {msg}
      </div>
    );
  }
  if (isEmpty) {
    return (
      <EmptyState
        title={emptyTitle ?? "Nothing here yet"}
        description={emptyDescription}
        action={emptyAction}
      />
    );
  }
  return <>{children}</>;
}

/* --------------------------------- VirtualList --------------------------------- */
export interface VirtualListProps<T> extends VirtualBaseProps<T> {
  renderItem: (item: T, index: number) => React.ReactNode;
  gap?: number;
}
export function VirtualList<T>({
  items,
  renderItem,
  getKey,
  estimateSize = 72,
  overscan = 8,
  height = "70vh",
  gap = 8,
  className,
  loading,
  error,
  emptyTitle,
  emptyDescription,
  emptyAction,
}: VirtualListProps<T>) {
  const parentRef = React.useRef<HTMLDivElement>(null);
  const v = useVirtualizer({
    count: items.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => estimateSize + gap,
    overscan,
    measureElement:
      typeof window !== "undefined" && "ResizeObserver" in window
        ? (el) => el.getBoundingClientRect().height + gap
        : undefined,
  });

  return (
    <StateWrapper
      loading={loading}
      error={error}
      isEmpty={items.length === 0}
      emptyTitle={emptyTitle}
      emptyDescription={emptyDescription}
      emptyAction={emptyAction}
    >
      <div
        ref={parentRef}
        style={{ height }}
        className={cn("overflow-auto -mx-1 px-1", className)}
      >
        <div style={{ height: v.getTotalSize(), width: "100%", position: "relative" }}>
          {v.getVirtualItems().map((row) => {
            const item = items[row.index];
            return (
              <div
                key={getKey(item, row.index)}
                data-index={row.index}
                ref={v.measureElement}
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  width: "100%",
                  transform: `translateY(${row.start}px)`,
                  paddingBottom: gap,
                }}
              >
                {renderItem(item, row.index)}
              </div>
            );
          })}
        </div>
      </div>
    </StateWrapper>
  );
}

/* -------------------------------- VirtualCardList -------------------------------- */
// Alias for semantic clarity when rendering rich card items.
export const VirtualCardList = VirtualList;

/* --------------------------------- VirtualGrid --------------------------------- */
export interface VirtualGridProps<T> extends VirtualBaseProps<T> {
  renderItem: (item: T, index: number) => React.ReactNode;
  minColumnWidth?: number; // used to compute column count from container width
  columnGap?: number;
  rowGap?: number;
}
export function VirtualGrid<T>({
  items,
  renderItem,
  getKey,
  estimateSize = 140,
  overscan = 6,
  height = "70vh",
  minColumnWidth = 260,
  columnGap = 12,
  rowGap = 12,
  className,
  loading,
  error,
  emptyTitle,
  emptyDescription,
  emptyAction,
}: VirtualGridProps<T>) {
  const parentRef = React.useRef<HTMLDivElement>(null);
  const [cols, setCols] = React.useState(1);

  React.useEffect(() => {
    const el = parentRef.current;
    if (!el) return;
    const compute = () => {
      const w = el.clientWidth;
      const c = Math.max(1, Math.floor((w + columnGap) / (minColumnWidth + columnGap)));
      setCols(c);
    };
    compute();
    const ro = new ResizeObserver(compute);
    ro.observe(el);
    return () => ro.disconnect();
  }, [minColumnWidth, columnGap]);

  const rowCount = Math.ceil(items.length / cols);
  const v = useVirtualizer({
    count: rowCount,
    getScrollElement: () => parentRef.current,
    estimateSize: () => estimateSize + rowGap,
    overscan,
  });

  return (
    <StateWrapper
      loading={loading}
      error={error}
      isEmpty={items.length === 0}
      emptyTitle={emptyTitle}
      emptyDescription={emptyDescription}
      emptyAction={emptyAction}
    >
      <div ref={parentRef} style={{ height }} className={cn("overflow-auto", className)}>
        <div style={{ height: v.getTotalSize(), width: "100%", position: "relative" }}>
          {v.getVirtualItems().map((row) => {
            const start = row.index * cols;
            const rowItems = items.slice(start, start + cols);
            return (
              <div
                key={row.key}
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  width: "100%",
                  transform: `translateY(${row.start}px)`,
                  paddingBottom: rowGap,
                  display: "grid",
                  gridTemplateColumns: `repeat(${cols}, minmax(0,1fr))`,
                  gap: columnGap,
                }}
              >
                {rowItems.map((item, i) => (
                  <div key={getKey(item, start + i)}>{renderItem(item, start + i)}</div>
                ))}
              </div>
            );
          })}
        </div>
      </div>
    </StateWrapper>
  );
}

/* --------------------------------- VirtualTable --------------------------------- */
export interface VirtualTableColumn<T> {
  key: string;
  header: React.ReactNode;
  cell: (item: T, index: number) => React.ReactNode;
  width?: string; // e.g. "1fr" | "160px"
  align?: "left" | "right" | "center";
}
export interface VirtualTableProps<T> extends VirtualBaseProps<T> {
  columns: VirtualTableColumn<T>[];
  onRowClick?: (item: T, index: number) => void;
  rowHeight?: number;
}
export function VirtualTable<T>({
  items,
  columns,
  getKey,
  rowHeight = 48,
  overscan = 10,
  height = "70vh",
  className,
  loading,
  error,
  onRowClick,
  emptyTitle,
  emptyDescription,
  emptyAction,
}: VirtualTableProps<T>) {
  const parentRef = React.useRef<HTMLDivElement>(null);
  const v = useVirtualizer({
    count: items.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => rowHeight,
    overscan,
  });
  const template = columns.map((c) => c.width ?? "1fr").join(" ");

  return (
    <StateWrapper
      loading={loading}
      error={error}
      isEmpty={items.length === 0}
      emptyTitle={emptyTitle}
      emptyDescription={emptyDescription}
      emptyAction={emptyAction}
    >
      <div className={cn("surface rounded-2xl border border-border overflow-hidden", className)}>
        <div
          className="grid text-[11px] uppercase tracking-wider text-muted-foreground font-medium bg-secondary/60 border-b border-border px-3 py-2"
          style={{ gridTemplateColumns: template, columnGap: 12 }}
        >
          {columns.map((c) => (
            <div key={c.key} className={cn("truncate", c.align === "right" && "text-right", c.align === "center" && "text-center")}>
              {c.header}
            </div>
          ))}
        </div>
        <div ref={parentRef} style={{ height }} className="overflow-auto">
          <div style={{ height: v.getTotalSize(), position: "relative", width: "100%" }}>
            {v.getVirtualItems().map((row) => {
              const item = items[row.index];
              return (
                <div
                  key={getKey(item, row.index)}
                  onClick={() => onRowClick?.(item, row.index)}
                  className={cn(
                    "grid items-center px-3 border-b border-border/60 text-sm",
                    onRowClick && "cursor-pointer hover:bg-secondary",
                  )}
                  style={{
                    position: "absolute",
                    top: 0,
                    left: 0,
                    width: "100%",
                    height: rowHeight,
                    transform: `translateY(${row.start}px)`,
                    gridTemplateColumns: template,
                    columnGap: 12,
                  }}
                >
                  {columns.map((c) => (
                    <div
                      key={c.key}
                      className={cn(
                        "truncate",
                        c.align === "right" && "text-right tabular-nums",
                        c.align === "center" && "text-center",
                      )}
                    >
                      {c.cell(item, row.index)}
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </StateWrapper>
  );
}

/* -------------------------------- VirtualTimeline -------------------------------- */
export interface VirtualTimelineProps<T> extends VirtualBaseProps<T> {
  renderItem: (item: T, index: number) => React.ReactNode;
}
export function VirtualTimeline<T>(props: VirtualTimelineProps<T>) {
  return <VirtualList {...props} estimateSize={props.estimateSize ?? 68} gap={0} />;
}
