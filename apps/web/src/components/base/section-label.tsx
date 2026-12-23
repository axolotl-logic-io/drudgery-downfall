import type { JSX, ReactNode } from "react";
import { mergeClasses } from "@/components/base/merge-classes.ts";

function SectionLabel({
  as: Tag = "span",
  children,
}: {
  readonly as?: "figcaption" | "h2" | "legend" | "p" | "span";
  readonly children: ReactNode;
}): JSX.Element {
  return (
    <Tag
      className={mergeClasses(
        "shrink-0 font-label text-sm font-semibold tracking-(--label-tracking) text-label-ink label-case label-caps",
        // A stack's gap doesn't reach a legend.
        Tag === "legend" && "mb-2",
      )}
    >
      {children}
    </Tag>
  );
}

export { SectionLabel };
