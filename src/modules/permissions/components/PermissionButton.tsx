// Permission-aware action button.
// - Denied: renders disabled, shows the exact reason via tooltip + toast on click.
// - Requires approval: the action is NOT performed. An approval request is
//   filed and the button switches to an explicit "Awaiting approval" state so
//   the operator is never left believing the act happened.
// - Allowed: runs the underlying action.
import { ReactNode, ButtonHTMLAttributes, useState } from "react";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";
import { Clock, Lock, ShieldAlert } from "lucide-react";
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
  const [pending, setPending] = useState(false);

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
      if (pending) {
        toast.info("Already awaiting approval", {
          description: `${permission} is with an approver. It will not run until approved.`,
        });
        return;
      }
      const note = window.prompt(
        `This action requires approval (${permission}). It will NOT run until an approver signs off. Add a reason:`,
        approvalReason ?? "",
      );
      if (note === null) return;
      try {
        await askApproval({ data: { permission_key: permission, entity_type: entityType, entity_id: entityId, reason: note } });
        setPending(true);
        toast.success("Approval requested", {
          description: "Nothing has changed yet — the action runs once an approver signs off.",
        });
      } catch (e: any) {
        toast.error("Could not request approval", { description: e?.message ?? String(e) });
      }
      return;
    }
    await onAction();
  };

  const title = denied
    ? `Denied: ${reason}`
    : pending
      ? `Awaiting approval: ${permission} — not yet performed`
      : needsApproval
        ? `Requires approval before it runs: ${permission}`
        : undefined;

  return (
    <button
      {...rest}
      onClick={handle}
      title={title}
      aria-disabled={denied || isLoading}
      data-permission={permission}
      data-permission-state={
        isLoading ? "loading" : denied ? "denied" : pending ? "pending-approval" : needsApproval ? "approval" : "allowed"
      }
      className={cn(
        className,
        denied && "opacity-50 cursor-not-allowed",
        needsApproval && !pending && "ring-1 ring-amber-500/40",
        pending && "ring-1 ring-amber-500/70 opacity-70",
      )}
    >
      {denied ? (
        <Lock className="h-3.5 w-3.5 mr-1 inline" />
      ) : pending ? (
        <Clock className="h-3.5 w-3.5 mr-1 inline text-amber-500" />
      ) : needsApproval ? (
        <ShieldAlert className="h-3.5 w-3.5 mr-1 inline text-amber-500" />
      ) : null}
      {pending ? "Awaiting approval" : children}
    </button>
  );
}
