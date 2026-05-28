import { useMemo, useState } from "react";
import { MOCK_IP_ARCHIVE } from "../data/ip-archive.mock";
import type {
  IpArchiveItem,
  IpCategory,
  IpPriority,
  IpStatus,
  ReviewHorizon,
} from "../types";

export function useIpArchive() {
  const items = MOCK_IP_ARCHIVE;

  const [query, setQuery] = useState("");
  const [selectedCategories, setSelectedCategories] = useState<IpCategory[]>([]);
  const [selectedStatuses, setSelectedStatuses] = useState<IpStatus[]>([]);
  const [selectedPriorities, setSelectedPriorities] = useState<IpPriority[]>([]);
  const [reviewHorizon, setReviewHorizon] = useState<ReviewHorizon | "all">("all");

  const filtered = useMemo(() => {
    return items.filter((item) => {
      const matchesQuery =
        !query ||
        item.title.toLowerCase().includes(query.toLowerCase()) ||
        item.summary.toLowerCase().includes(query.toLowerCase()) ||
        item.tags.some((t) => t.toLowerCase().includes(query.toLowerCase()));

      const matchesCategory =
        selectedCategories.length === 0 || selectedCategories.includes(item.category);

      const matchesStatus =
        selectedStatuses.length === 0 || selectedStatuses.includes(item.status);

      const matchesPriority =
        selectedPriorities.length === 0 || selectedPriorities.includes(item.priority);

      const matchesHorizon =
        reviewHorizon === "all" || matchesReviewHorizon(item.reviewDate, reviewHorizon);

      return matchesQuery && matchesCategory && matchesStatus && matchesPriority && matchesHorizon;
    });
  }, [items, query, selectedCategories, selectedStatuses, selectedPriorities, reviewHorizon]);

  const companyChanging = useMemo(
    () => filtered.filter((i) => i.priority === "Company-Changing"),
    [filtered],
  );

  const reviewQueue = useMemo(() => {
    const now = new Date();
    return [...filtered]
      .filter((i) => new Date(i.reviewDate) > now)
      .sort((a, b) => new Date(a.reviewDate).getTime() - new Date(b.reviewDate).getTime());
  }, [filtered]);

  return {
    items,
    filtered,
    companyChanging,
    reviewQueue,
    query,
    setQuery,
    selectedCategories,
    setSelectedCategories,
    selectedStatuses,
    setSelectedStatuses,
    selectedPriorities,
    setSelectedPriorities,
    reviewHorizon,
    setReviewHorizon,
  };
}

function matchesReviewHorizon(dateStr: string, horizon: ReviewHorizon): boolean {
  const d = new Date(dateStr);
  const now = new Date();
  const diffMs = d.getTime() - now.getTime();
  const diffDays = diffMs / (1000 * 60 * 60 * 24);

  switch (horizon) {
    case "1 month":
      return diffDays <= 30;
    case "6 months":
      return diffDays <= 180;
    case "1 year":
      return diffDays <= 365;
    case "5 years":
      return diffDays <= 365 * 5;
    default:
      return true;
  }
}

export function useIpArchiveItem(id: string | undefined) {
  const items = MOCK_IP_ARCHIVE;
  return useMemo(() => items.find((i) => i.id === id) ?? null, [items, id]);
}
