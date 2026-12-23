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
  const layout =
    compact === true
      ? "grid-cols-control-row gap-3 py-2.25"
      : "grid-cols-finder-row gap-x-3.5 gap-y-2 py-2.75";
  return (
    <li
      className={mergeClasses(
        "relative grid min-w-0 items-center border-line-row border-b px-2 last:border-b-0 hover:bg-field/60 has-[a:focus-visible]:bg-field/60",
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
}: Omit<ComponentProps<typeof Link>, "className"> & {
  readonly compact?: boolean;
}): JSX.Element {
  const size =
    compact === true
      ? "inline-block text-finder-name-compact leading-snug"
      : "inline-flex items-center text-finder-name leading-snug";
  return (
    <Link
      {...props}
      className={mergeClasses(
        "min-h-target max-w-full min-w-target content-center font-heading font-semibold wrap-anywhere after:absolute after:inset-0 hover:text-primary focus-visible:outline-none focus-visible:after:[outline:var(--focus-outline)] focus-visible:after:outline-offset-(--focus-offset)",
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
    <span className="inline-flex max-w-full items-center gap-1 rounded-full border border-line px-1.5 text-xs leading-4.5 wrap-anywhere text-muted">
      {children}
    </span>
  );
}

export { FinderLink, FinderRow, FinderTag };
