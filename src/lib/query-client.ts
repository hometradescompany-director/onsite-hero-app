import { QueryClient } from "@tanstack/react-query";

/** One cache per router/request; interval reads must never run in hidden tabs. */
export function createAtlasQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { refetchIntervalInBackground: false },
    },
  });
}