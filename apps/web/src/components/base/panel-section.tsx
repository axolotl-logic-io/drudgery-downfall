import type { JSX, ReactNode } from "react";

export function PanelLabel({
  as: Tag = "p",
  id,
  children,
}: {
  readonly as?: "legend" | "p";
  readonly id?: string;
  readonly children: ReactNode;
}): JSX.Element {
  return (
    <Tag
      className="px-2 pt-2 pb-1 font-heading text-xs tracking-(--panel-label-tracking) text-muted panel-label-case"
      id={id}
    >
      {children}
    </Tag>
  );
}

export function PanelRule(): JSX.Element {
  return (
    <hr className="mx-1 my-2 h-(--panel-separator-size) border-0 bg-(image:--panel-separator)" />
  );
}

export function PanelRows({
  children,
}: {
  readonly children: ReactNode;
}): JSX.Element {
  return (
    <div className="divide-y divide-line/45 overflow-hidden rounded-action border border-line bg-action-paper [&>*]:rounded-none [&>*]:focus-visible:-outline-offset-(--focus-offset)">
      {children}
    </div>
  );
}
