// Client hook — resolves a permission decision for the signed-in user.
// Wraps `explainPermissionDecision` in a React Query.
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { explainPermissionDecision } from "../lib/permissions.functions";
import type { PermissionDecision } from "../types";

export function usePermission(key: string) {
  const fn = useServerFn(explainPermissionDecision);
  return useQuery({
    queryKey: ["permission", key],
    queryFn: async (): Promise<PermissionDecision & { roles: string[] }> =>
      fn({ data: { permission_key: key } }),
    staleTime: 60_000,
  });
}
