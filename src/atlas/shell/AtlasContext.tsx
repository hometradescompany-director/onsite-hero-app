// Atlas shell context — the single selected entity shared by all three lenses.
//
// The selection is not a second global state system: it lives in the URL
// search params of the /atlas route, so refresh, direct linking and lens
// switching all restore it for free. This provider is a typed reader/writer
// over those params.
import { createContext, useCallback, useContext, useMemo, type ReactNode } from "react";
import { useNavigate } from "@tanstack/react-router";

export type AtlasSelection = {
  kind: string;
  id: string;
  label?: string;
} | null;

type AtlasContextValue = {
  selection: AtlasSelection;
  select: (next: AtlasSelection) => void;
  clear: () => void;
};

const Ctx = createContext<AtlasContextValue>({
  selection: null,
  select: () => {},
  clear: () => {},
});

export type AtlasSearch = {
  selKind?: string;
  selId?: string;
  selLabel?: string;
};

export function AtlasContextProvider({
  search,
  children,
}: {
  search: AtlasSearch;
  children: ReactNode;
}) {
  const nav = useNavigate();

  const selection = useMemo<AtlasSelection>(() => {
    if (!search.selKind || !search.selId) return null;
    return { kind: search.selKind, id: search.selId, label: search.selLabel };
  }, [search.selKind, search.selId, search.selLabel]);

  const select = useCallback(
    (next: AtlasSelection) => {
      nav({
        to: ".",
        search: (prev: Record<string, unknown>) => ({
          ...prev,
          selKind: next?.kind,
          selId: next?.id,
          selLabel: next?.label,
        }),
        replace: true,
      });
    },
    [nav],
  );

  const clear = useCallback(() => select(null), [select]);

  const value = useMemo(() => ({ selection, select, clear }), [selection, select, clear]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAtlasContext() {
  return useContext(Ctx);
}
