import { Plus } from "lucide-react";
import { Link } from "@tanstack/react-router";

type CommonProps = {
  label?: string;
  className?: string;
};

type ButtonProps = CommonProps & {
  onClick: () => void;
  to?: never;
};

type LinkProps = CommonProps & {
  to: string;
  onClick?: never;
};

/**
 * Reusable floating action button. Bottom-right, above the mobile tab bar.
 * Use either `to` (navigate) or `onClick` (open dialog / handler).
 */
export function FloatingAddButton(props: ButtonProps | LinkProps) {
  const cls =
    "fixed bottom-24 right-4 z-30 inline-flex items-center gap-2 h-14 pl-4 pr-5 rounded-full gradient-primary text-primary-foreground shadow-glow font-semibold text-sm active:scale-95 transition " +
    (props.className ?? "");
  const inner = (
    <>
      <Plus className="h-5 w-5" />
      {props.label ?? "Add"}
    </>
  );
  if ("to" in props && props.to) {
    return (
      <Link to={props.to} className={cls} aria-label={props.label ?? "Add"}>
        {inner}
      </Link>
    );
  }
  return (
    <button
      type="button"
      onClick={(props as ButtonProps).onClick}
      className={cls}
      aria-label={props.label ?? "Add"}
    >
      {inner}
    </button>
  );
}
