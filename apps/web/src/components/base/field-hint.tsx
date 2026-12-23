import type { ComponentProps, JSX } from "react";
import { mergeClasses } from "@/components/base/merge-classes.ts";

function FieldHint({
  as: Element = "p",
  className = "",
  ...props
}: ComponentProps<"p"> & { readonly as?: "p" | "figcaption" }): JSX.Element {
  return (
    <Element
      {...props}
      className={mergeClasses("text-muted text-sm", className)}
    />
  );
}

export { FieldHint };
