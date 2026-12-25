import type { ComponentProps, JSX, ReactNode } from "react";
import { mergeClasses } from "@/components/base/merge-classes.ts";
import { Stack } from "@/components/base/stack.tsx";

const GUTTERS = "px-4 pt-6 sm:px-8 sm:pt-8";
const INSETS = {
  none: "",
  padded: `${GUTTERS} pb-6 sm:pb-7`,
  "padded-above-dock": `${GUTTERS} pb-paragraph-bottom sm:pb-0`,
};

function PageWorkspace({
  as = "div",
  inset = "none",
  gap = 6,
  children,
}: {
  readonly as?: "article" | "div";
  readonly inset?: keyof typeof INSETS;
  readonly gap?: ComponentProps<typeof Stack>["gap"];
  readonly children: ReactNode;
}): JSX.Element {
  return (
    <Stack
      as={as}
      className={mergeClasses("relative", INSETS[inset])}
      gap={gap}
    >
      {children}
    </Stack>
  );
}

export { PageWorkspace };
