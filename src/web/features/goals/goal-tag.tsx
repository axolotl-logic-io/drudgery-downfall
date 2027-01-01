import type { JSX, ReactNode } from "react";

/** A word or two about a goal, beside its name. */
function GoalTag({ children }: { readonly children: ReactNode }): JSX.Element {
  return (
    <span className="inline-flex max-w-full items-center gap-1 rounded-full border border-line px-1.5 text-xs leading-4.5 wrap-anywhere text-muted">
      {children}
    </span>
  );
}

export { GoalTag };
