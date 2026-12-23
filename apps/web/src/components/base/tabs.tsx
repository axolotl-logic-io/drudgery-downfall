"use client";

import { Tabs } from "@base-ui/react/tabs";
import type { JSX } from "react";
import { BUTTON_BASE } from "@/components/base/button-appearance.ts";
import { mergeClasses } from "@/components/base/merge-classes.ts";

const TAB_LIST = "grid auto-cols-fr grid-flow-col border-line";
const LIST_STYLE = {
  segmented: "gap-0.5 rounded-action border bg-field p-0.5",
  folder: "relative items-end gap-1 border-b px-header-gutter",
};

const TAB_STYLE = {
  segmented:
    "rounded-[calc(var(--action-radius)-1px)] text-segmented-tab not-aria-selected:text-action-ink not-aria-selected:hover:bg-foreground/9 active-tab aria-selected:font-semibold",
  folder:
    "translate-y-1 gap-1.5 rounded-t-action rounded-b-none border-line border-b-0 bg-secondary-surface font-heading text-muted text-sm motion-safe:transition-transform not-aria-selected:hover:translate-y-0.5 not-aria-selected:hover:text-foreground aria-selected:-mb-px aria-selected:translate-y-0 aria-selected:bg-field aria-selected:pb-px aria-selected:font-semibold aria-selected:text-foreground",
};

type TabStyle = keyof typeof TAB_STYLE;

function TabList({
  appearance,
  className,
  ...props
}: Omit<Tabs.List.Props, "className"> & {
  readonly appearance: TabStyle;
  readonly className?: string;
}): JSX.Element {
  return (
    <Tabs.List
      {...props}
      activateOnFocus={true}
      className={mergeClasses(TAB_LIST, LIST_STYLE[appearance], className)}
    />
  );
}

function Tab({
  appearance,
  className,
  ...props
}: Omit<Tabs.Tab.Props, "className"> & {
  readonly appearance: TabStyle;
  readonly className?: string;
}): JSX.Element {
  return (
    <Tabs.Tab
      {...props}
      className={mergeClasses(
        BUTTON_BASE,
        "min-w-0 px-1 font-medium",
        TAB_STYLE[appearance],
        className,
      )}
    />
  );
}

export { Tab, TabList };
