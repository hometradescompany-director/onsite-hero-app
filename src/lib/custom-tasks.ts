// Frontend-only persistence for unified Task Library records.
// Mirrors custom-templates.ts but stores merged task records (template + SOP).
import { useEffect, useState, useCallback } from "react";
import type { UnifiedTask } from "./task-library";

const KEY = "htc.custom-tasks.v1";
const EVT = "htc:custom-tasks";

function read(): UnifiedTask[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

function write(items: UnifiedTask[]) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(KEY, JSON.stringify(items));
  window.dispatchEvent(new Event(EVT));
}

export function useCustomTasks() {
  const [items, setItems] = useState<UnifiedTask[]>(read);

  useEffect(() => {
    const h = () => setItems(read());
    window.addEventListener(EVT, h);
    window.addEventListener("storage", h);
    return () => {
      window.removeEventListener(EVT, h);
      window.removeEventListener("storage", h);
    };
  }, []);

  const add = useCallback((t: UnifiedTask) => {
    const next = [t, ...read()];
    write(next);
  }, []);

  const update = useCallback((id: string, patch: Partial<UnifiedTask>) => {
    const next = read().map((t) =>
      t.id === id ? { ...t, ...patch, updatedAt: Date.now() } : t,
    );
    write(next);
  }, []);

  const remove = useCallback((id: string) => {
    write(read().filter((t) => t.id !== id));
  }, []);

  return { items, add, update, remove };
}

export function newTaskId() {
  return `task-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}
