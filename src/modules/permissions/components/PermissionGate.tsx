// Declarative gate for action buttons.
// Renders children only if allowed; otherwise renders a disabled fallback
// with an accessible reason ("You do not have permission to X").
import { ReactNode } from "react";
import { usePermission } from "../hooks/usePermission";

interface Props {
  permission: string;
  children: ReactNode;
  /** Rendered when denied. Receives the reason string. */
  fallback?: (reason: string) => ReactNode;
  /** Rendered when approval is required (still allowed to trigger a request). */
  approvalHint?: ReactNode;
}

export function PermissionGate({ permission, children, fallback, approvalHint }: Props) {
  const { data, isLoading } = usePermission(permission);
  if (isLoading) return null;
  if (!data?.allowed) {
    return <>{fallback ? fallback(data?.reason ?? "denied") : null}</>;
  }
  return (
    <>
      {children}
      {data.requires_approval && approvalHint}
    </>
  );
}
