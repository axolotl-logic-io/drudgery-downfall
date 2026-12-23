import type { JSX, ReactNode } from "react";
import { mergeClasses } from "@/components/base/merge-classes.ts";

function VitalRows({
  children,
  compact = false,
}: {
  readonly children: ReactNode;
  readonly compact?: boolean;
}): JSX.Element {
  return (
    <div
      className={mergeClasses(
        "grid grid-cols-control-row items-center gap-x-3.5 gap-y-2",
        compact && "@max-fight-progress:gap-x-2",
      )}
    >
      {children}
    </div>
  );
}

function VitalLabel({
  children,
  compact = false,
}: {
  readonly children: ReactNode;
  readonly compact?: boolean;
}): JSX.Element {
  return (
    <span
      className={mergeClasses(
        "flex items-center gap-2 font-heading text-grimoire-title whitespace-nowrap",
        compact && "@max-fight-progress:gap-1 @max-fight-progress:text-sm",
      )}
    >
      {children}
    </span>
  );
}

function VitalValue({
  children,
}: {
  readonly children: ReactNode;
}): JSX.Element {
  return (
    <span className="text-end text-sm whitespace-nowrap tabular-nums">
      {children}
    </span>
  );
}

export { VitalLabel, VitalRows, VitalValue };
