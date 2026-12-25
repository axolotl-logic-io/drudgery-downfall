import type { JSX, ReactNode } from "react";
import { mergeClasses } from "@/components/base/merge-classes.ts";

const DOCK_LAYOUT =
  "grid border-line bg-surface shadow-raised sm:static sm:flex sm:gap-2 sm:self-start";
const DOCK_PLACEMENT = {
  sticky:
    "sticky bottom-0 z-(--z-sticky-control) grid-cols-4 gap-1 rounded-control border p-1 pb-essay-dock-bottom",
  fixed:
    "fixed inset-x-0 bottom-(--keyboard-inset) z-(--z-dock) grid-cols-paragraph-dock gap-1.5 border-t px-2.5 pt-2 pb-paragraph-dock-bottom sm:rounded-control sm:border",
} as const;

function EssayDock({
  label,
  placement,
  children,
}: {
  readonly label: string;
  readonly placement: keyof typeof DOCK_PLACEMENT;
  readonly children: ReactNode;
}): JSX.Element {
  return (
    <fieldset
      className={mergeClasses(DOCK_LAYOUT, DOCK_PLACEMENT[placement])}
      data-essay-dock=""
    >
      <legend className="sr-only">{label}</legend>
      {children}
    </fieldset>
  );
}

export { EssayDock };
