// React hook for accessing the service catalogue.
// Currently backed by mock data; swap the source here when the DB lands and
// every consumer benefits without any other change.
import { useMemo } from "react";
import { MOCK_SERVICES } from "../data/services.mock";
import type { Service, ServiceCategory } from "../types";

export interface UseServicesOptions {
  category?: ServiceCategory | "All";
  search?: string;
  activeOnly?: boolean;
}

export function useServices(options: UseServicesOptions = {}): Service[] {
  const { category = "All", search = "", activeOnly = true } = options;
  return useMemo(() => {
    const q = search.trim().toLowerCase();
    return MOCK_SERVICES.filter((s) => {
      if (activeOnly && !s.active) return false;
      if (category !== "All" && s.category !== category) return false;
      if (!q) return true;
      return (
        s.title.toLowerCase().includes(q) ||
        s.shortDescription.toLowerCase().includes(q) ||
        s.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [category, search, activeOnly]);
}

export function useService(id: string | undefined): Service | undefined {
  return useMemo(() => MOCK_SERVICES.find((s) => s.id === id), [id]);
}
