// Shared hook: resolve a Street View hero image for an address.
// Returns null while loading or whenever imagery is unavailable, so callers
// simply fall back to the branded SVG silhouette.
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getPropertyStreetViewHero } from "@/modules/customer-portal/lib/street-view.functions";

export function usePropertyHero(address: string | null, size: "hero" | "twin" = "hero") {
  const load = useServerFn(getPropertyStreetViewHero);
  const enabled = !!address && address.trim().length >= 6;

  const { data, isLoading } = useQuery({
    queryKey: ["property-street-view", address, size],
    queryFn: () => load({ data: { address: address!, size } }),
    enabled,
    staleTime: 24 * 60 * 60_000,
    retry: false,
  });

  return {
    heroUrl: data?.available ? data.dataUrl : null,
    loading: enabled && isLoading,
    reason: data && !data.available ? data.reason : null,
  };
}
