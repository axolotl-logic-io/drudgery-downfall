import type { JSX, ReactNode } from "react";
import { mergeClasses } from "@/components/base/merge-classes.ts";

const DOCK_LAYOUT =
  "grid border-line bg-surface shadow-raised sm:static sm:flex sm:gap-2 sm:self-start max-sm:[&>[data-button]]:flex-col max-sm:[&>[data-button]]:gap-0 max-sm:[&>[data-button]]:px-0.5 max-sm:[&>[data-button]]:text-xs max-sm:[&>[data-button]]:whitespace-nowrap";
const OUTLINE_DOCK =
  "sticky bottom-0 z-(--z-sticky-control) grid-cols-4 gap-1 rounded-control border p-1 pb-essay-dock-bottom";
const PARAGRAPH_DOCK =
  "fixed inset-x-0 bottom-(--keyboard-inset) z-(--z-dock) grid-cols-paragraph-dock gap-1.5 border-t px-2.5 pt-2 pb-paragraph-dock-bottom sm:rounded-control sm:border";

function EssayDock({
  label,
  paragraph,
  children,
}: {
  readonly label: string;
  readonly paragraph?: boolean;
  readonly children: ReactNode;
}): JSX.Element {
  let layout = OUTLINE_DOCK;
  if (paragraph === true) {
    layout = PARAGRAPH_DOCK;
  }
  return (
    <fieldset className={mergeClasses(DOCK_LAYOUT, layout)} data-essay-dock="">
      <legend className="sr-only">{label}</legend>
      {children}
    </fieldset>
  );
}

export { EssayDock };
