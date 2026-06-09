// Intelligence — top event names (last 7d).
export function TopEventNames({
  items,
}: {
  items: { name: string; count: number }[];
}) {
  if (items.length === 0) return null;
  const max = Math.max(...items.map((i) => i.count));
  return (
    <div className="surface rounded-2xl border border-border p-3 space-y-2">
      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
        Top events · last 7d
      </p>
      <ul className="space-y-1.5">
        {items.map((it) => (
          <li key={it.name} className="text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono truncate">{it.name}</span>
              <span className="text-muted-foreground tabular-nums">{it.count}</span>
            </div>
            <div className="h-1 mt-0.5 rounded bg-muted overflow-hidden">
              <div
                className="h-full bg-primary"
                style={{ width: `${(it.count / max) * 100}%` }}
              />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
