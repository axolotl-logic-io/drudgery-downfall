import type { ComponentPropsWithRef, ElementType, JSX } from "react";
import { mergeClasses } from "@/components/base/merge-classes.ts";

// The spaces a stack can leave between its parts.
const GAPS = {
  1: "gap-1",
  2: "gap-2",
  3: "gap-3",
  4: "gap-4",
  6: "gap-6",
};

const ALIGNMENTS = {
  stretch: "",
  start: "items-start",
  center: "items-center",
};

type StackElement =
  | "article"
  | "div"
  | "fieldset"
  | "figure"
  | "form"
  | "header"
  | "ol"
  | "section"
  | "span"
  | "ul";
type StackGap = keyof typeof GAPS;

interface StackLook {
  readonly gap: StackGap;
  readonly align?: keyof typeof ALIGNMENTS;
}

type StackProps<Name extends StackElement> = ComponentPropsWithRef<Name> &
  StackLook & { readonly as?: Name };

// Parts one under another with the same space between each. as names the
// element, and className adds layout, such as a width.
function Stack<Name extends StackElement = "div">(
  props: StackProps<Name>,
): JSX.Element;
function Stack({
  as: Tag = "div",
  gap,
  align = "stretch",
  className,
  ...props
}: StackLook & {
  readonly as?: ElementType;
  readonly className?: string;
}): JSX.Element {
  return (
    <Tag
      {...props}
      className={mergeClasses(
        "flex min-w-0 flex-col",
        GAPS[gap],
        ALIGNMENTS[align],
        className,
      )}
    />
  );
}

export { Stack };
