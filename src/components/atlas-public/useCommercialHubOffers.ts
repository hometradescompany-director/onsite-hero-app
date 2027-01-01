import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { listCommercialHubOffers } from "@/lib/commercial-hubs.functions";

export function useCommercialHubOffers() {
  const list = useServerFn(listCommercialHubOffers);
  return useQuery({
    queryKey: ["commercial-hub-offers", "100-v1"],
    queryFn: () => list(),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    retry: false,
  });
}
