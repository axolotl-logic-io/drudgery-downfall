import type { JSX, ReactNode } from "react";
import { mergeClasses } from "@/web/base/merge-classes.ts";

const MARK_STYLE = {
  checked: "border-primary bg-primary",
  unchecked: "border-line bg-field",
  pending: "border-primary bg-field",
  unadded: "border-dashed border-line bg-transparent",
  unscheduled: "border-transparent bg-transparent",
};

/** The control is either inside the group, such as a checkbox, or the group itself. */
const TASK_HOVER =
  "group-has-[:enabled:not([aria-disabled]):hover]/task:border-primary group-[:enabled:not([aria-disabled]):hover]/task:border-primary";

function CheckSquare({
  mark,
  compact = false,
  children,
}: {
  readonly mark: keyof typeof MARK_STYLE;
  readonly compact?: boolean;
  readonly children?: ReactNode;
}): JSX.Element {
  const size = compact === true ? "size-5 border" : "size-6.5 border-2";
  return (
    <span
      className={mergeClasses(
        "grid shrink-0 place-items-center rounded-control text-on-primary",
        size,
        MARK_STYLE[mark],
        TASK_HOVER,
      )}
    >
      {children}
    </span>
  );
}

export { CheckSquare };
