import Link from "next/link";
import type { ComponentProps, JSX, ReactNode } from "react";
import { mergeClasses } from "@/components/base/merge-classes.ts";

function FinderRow({
  compact = false,
  children,
}: {
  readonly compact?: boolean;
  readonly children: ReactNode;
}): JSX.Element {
  let layout = "grid-cols-finder-row gap-x-3.5 gap-y-2 border-line/40 py-2.75";
  if (compact === true) {
    layout = "grid-cols-control-row gap-3 border-line/35 py-2.25";
  }
  return (
    <li
      className={mergeClasses(
        "relative grid min-w-0 items-center border-b px-2 last:border-b-0 hover:bg-field/70 has-[a:focus-visible]:bg-field/70",
        layout,
      )}
    >
      {children}
    </li>
  );
}

function FinderLink({
  compact = false,
  ...props
}: ComponentProps<typeof Link> & { readonly compact?: boolean }): JSX.Element {
  let size = "inline-flex items-center text-finder-name leading-snug";
  if (compact === true) {
    size = "inline-block text-finder-name-compact leading-snug";
  }
  return (
    <Link
      {...props}
      className={mergeClasses(
        "min-h-target max-w-full min-w-target content-center font-heading font-semibold wrap-anywhere after:absolute after:inset-0 hover:text-primary focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-(--focus-offset) focus-visible:after:outline-focus",
        size,
      )}
      data-finder-link=""
    />
  );
}

function FinderTag({
  children,
}: {
  readonly children: ReactNode;
}): JSX.Element {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-line px-1.5 text-xs leading-4.5 text-muted">
      {children}
    </span>
  );
}

export { FinderLink, FinderRow, FinderTag };
