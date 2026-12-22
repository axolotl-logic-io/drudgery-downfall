import type { JSX, ReactNode } from "react";

export function SectionLabel({
  as: Tag = "span",
  children,
}: {
  readonly as?: "h2" | "p" | "span";
  readonly children: ReactNode;
}): JSX.Element {
  return (
    <Tag className="shrink-0 font-label text-sm font-semibold tracking-(--label-tracking) text-label-ink label-case label-caps">
      {children}
    </Tag>
  );
}
