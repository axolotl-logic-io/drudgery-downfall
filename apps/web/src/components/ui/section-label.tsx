import type { JSX, ReactNode } from "react";

export function SectionLabel({
  as: Tag = "span",
  children,
}: {
  readonly as?: "h2" | "p" | "span";
  readonly children: ReactNode;
}): JSX.Element {
  return (
    <Tag className="label-caps label-case shrink-0 font-label font-semibold text-label-ink text-sm tracking-(--label-tracking)">
      {children}
    </Tag>
  );
}
