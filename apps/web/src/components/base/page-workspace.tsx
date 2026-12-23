import type { ComponentProps, JSX, ReactNode } from "react";
import { mergeClasses } from "@/components/base/merge-classes.ts";
import { Stack } from "@/components/base/stack.tsx";

const GUTTERS = "px-4 pt-6 sm:px-8 sm:pt-8";
const INSETS = {
  none: "",
  padded: `${GUTTERS} pb-6 sm:pb-7`,
  // Leaves room at the bottom of a narrow screen for the dock fixed there.
  "padded-above-dock": `${GUTTERS} pb-paragraph-bottom sm:pb-0`,
};

// The content below the trail band. Pages inside a grimoire share a padded
// inset from its frame.
function PageWorkspace({
  as = "div",
  inset = "none",
  gap = 6,
  className,
  children,
}: {
  readonly as?: "article" | "div";
  readonly inset?: keyof typeof INSETS;
  readonly gap?: ComponentProps<typeof Stack>["gap"];
  readonly className?: string;
  readonly children: ReactNode;
}): JSX.Element {
  return (
    <Stack
      as={as}
      className={mergeClasses("relative", INSETS[inset], className)}
      gap={gap}
    >
      {children}
    </Stack>
  );
}

export { PageWorkspace };
