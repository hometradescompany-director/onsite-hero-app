// Frontend-only persistence for user-added templates across the 5 library tabs.
// Stored in localStorage so they survive reloads without a DB round-trip.
import { useEffect, useState, useCallback } from "react";
import type {
  QuoteTemplate,
  FollowupTemplate,
  VariationTemplate,
  InspectionReportTemplate,
  DepositRequestTemplate,
} from "./template-library";

export type CustomTemplateKind =
  | "quotes"
  | "followups"
  | "variations"
  | "inspections"
  | "deposits";

type KindMap = {
  quotes: QuoteTemplate;
  followups: FollowupTemplate;
  variations: VariationTemplate;
  inspections: InspectionReportTemplate;
  deposits: DepositRequestTemplate;
};

const KEY = "htc.custom-templates.v1";

type Store = {
  quotes: QuoteTemplate[];
  followups: FollowupTemplate[];
  variations: VariationTemplate[];
  inspections: InspectionReportTemplate[];
  deposits: DepositRequestTemplate[];
};

const empty: Store = {
  quotes: [],
  followups: [],
  variations: [],
  inspections: [],
  deposits: [],
};

function read(): Store {
  if (typeof window === "undefined") return empty;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return empty;
    return { ...empty, ...JSON.parse(raw) };
  } catch {
    return empty;
  }
}

function write(s: Store) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(KEY, JSON.stringify(s));
  window.dispatchEvent(new Event("htc:custom-templates"));
}

export function useCustomTemplates<K extends CustomTemplateKind>(kind: K) {
  const [store, setStore] = useState<Store>(read);

  useEffect(() => {
    const handler = () => setStore(read());
    window.addEventListener("htc:custom-templates", handler);
    window.addEventListener("storage", handler);
    return () => {
      window.removeEventListener("htc:custom-templates", handler);
      window.removeEventListener("storage", handler);
    };
  }, []);

  const items = store[kind] as KindMap[K][];

  const add = useCallback(
    (item: KindMap[K]) => {
      const next = read();
      (next[kind] as KindMap[K][]).unshift(item);
      write(next);
    },
    [kind],
  );

  const remove = useCallback(
    (id: string) => {
      const next = read();
      (next[kind] as KindMap[K][]) = (next[kind] as KindMap[K][]).filter(
        (t) => t.id !== id,
      );
      write(next);
    },
    [kind],
  );

  return { items, add, remove };
}

export function newId(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}
