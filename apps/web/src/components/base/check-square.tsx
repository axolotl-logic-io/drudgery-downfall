import type { JSX, ReactNode } from "react";
import { mergeClasses } from "@/components/base/merge-classes.ts";

const MARK_STYLE = {
  checked: "border-primary bg-primary",
  unchecked: "border-line bg-field",
  pending: "border-primary bg-field",
  unadded: "border-dashed border-line bg-transparent",
  untracked: "border-line bg-transparent opacity-40",
};

// The square of a task the user can check off, under their pointer (see
// task-check.tsx).
const TASK_HOVER =
  "group-has-[:enabled:not([aria-disabled]):hover]/task:border-primary";

function CheckSquare({
  mark,
  compact = false,
  className = "",
  children,
}: {
  readonly mark: keyof typeof MARK_STYLE;
  readonly compact?: boolean;
  readonly className?: string;
  readonly children?: ReactNode;
}): JSX.Element {
  let size = "size-6.5 border-2";
  if (compact === true) {
    size = "size-5 border";
  }
  return (
    <span
      className={mergeClasses(
        "grid shrink-0 place-items-center rounded-control text-on-primary",
        size,
        MARK_STYLE[mark],
        TASK_HOVER,
        className,
      )}
    >
      {children}
    </span>
  );
}

export { CheckSquare };
