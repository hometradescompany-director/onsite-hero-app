// Permission-aware action button.
// - Denied: renders disabled, shows the exact reason via tooltip + toast on click.
// - Requires approval: the action is NOT performed. An approval request is
//   filed and the button switches to an explicit "Awaiting approval" state so
//   the operator is never left believing the act happened.
// - Allowed: runs the underlying action.
import { ReactNode, ButtonHTMLAttributes, useState } from "react";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";
import { Lock, ShieldAlert } from "lucide-react";
import { cn } from "@/lib/utils";
import { usePermission } from "../hooks/usePermission";
import { requestApproval } from "../lib/permissions.functions";

type Props = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "onClick"> & {
  permission: string;
  onAction: () => void | Promise<void>;
  children: ReactNode;
  entityType?: string;
  entityId?: string;
  /** Reason prefilled for the approval request when requires_approval=true. */
  approvalReason?: string;
};

export function PermissionButton({
  permission, onAction, children, className, entityType, entityId, approvalReason, ...rest
}: Props) {
  const { data, isLoading } = usePermission(permission);
  const askApproval = useServerFn(requestApproval);

  const denied = !isLoading && !data?.allowed;
  const needsApproval = !!data?.allowed && !!data?.requires_approval;
  const reason = data?.reason ?? "You do not have permission to perform this action.";

  const handle = async () => {
    if (isLoading) return;
    if (denied) {
      toast.error("Not permitted", { description: reason });
      return;
    }
    if (needsApproval) {
      const note = window.prompt(
        `This action requires approval (${permission}). Add a reason for the approver:`,
        approvalReason ?? "",
      );
      if (note === null) return;
      try {
        await askApproval({ data: { permission_key: permission, entity_type: entityType, entity_id: entityId, reason: note } });
        toast.success("Approval requested", { description: `${permission} is pending review.` });
      } catch (e: any) {
        toast.error("Could not request approval", { description: e?.message ?? String(e) });
      }
      return;
    }
    await onAction();
  };

  const title = denied
    ? `Denied: ${reason}`
    : needsApproval
      ? `Requires approval: ${permission}`
      : undefined;

  return (
    <button
      {...rest}
      onClick={handle}
      title={title}
      aria-disabled={denied || isLoading}
      data-permission={permission}
      data-permission-state={isLoading ? "loading" : denied ? "denied" : needsApproval ? "approval" : "allowed"}
      className={cn(
        className,
        denied && "opacity-50 cursor-not-allowed",
        needsApproval && "ring-1 ring-amber-500/40",
      )}
    >
      {denied ? <Lock className="h-3.5 w-3.5 mr-1 inline" /> : needsApproval ? <ShieldAlert className="h-3.5 w-3.5 mr-1 inline text-amber-500" /> : null}
      {children}
    </button>
  );
}
