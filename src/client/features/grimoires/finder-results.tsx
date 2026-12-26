import Link from "next/link";
import type { ComponentProps, JSX, ReactNode } from "react";

const LINK_CLASS =
  "inline-block min-h-target max-w-full min-w-target content-center font-heading text-finder-name leading-snug font-semibold wrap-anywhere after:absolute after:inset-0 hover:text-primary focus-visible:outline-none focus-visible:after:[outline:var(--focus-outline)] focus-visible:after:outline-offset-(--focus-offset)";

function FinderRow({
  children,
}: {
  readonly children: ReactNode;
}): JSX.Element {
  return (
    <li className="relative grid min-w-0 grid-cols-control-row items-center gap-3 border-b border-line-row px-2 py-2.25 last:border-b-0 hover:bg-field/60 has-[a:focus-visible]:bg-field/60">
      {children}
    </li>
  );
}

function FinderLink(
  props: Omit<ComponentProps<typeof Link>, "className">,
): JSX.Element {
  return <Link {...props} className={LINK_CLASS} />;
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
