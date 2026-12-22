import type { ComponentProps, JSX } from "react";
import { mergeClasses } from "./merge-classes.ts";

export function FolioSection({
  className = "",
  ...props
}: ComponentProps<"section">): JSX.Element {
  return (
    <section
      {...props}
      className={mergeClasses("flex min-w-0 flex-col gap-2", className)}
    />
  );
}
